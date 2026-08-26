import os
import json
import shutil
import tempfile
import asyncio
import logging
from typing import Optional, List
from uuid import UUID
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy import select, update, func, delete, insert
import redis.asyncio as aioredis

from src.config import settings
from src.checker import check_output
from src.sandbox import run_in_sandbox
from src.compilers import prepare_and_compile

# We import the DB models directly to perform updates
import sys
# Add apps/api to path if models are shared, or define minimal ORM/table schemas
from sqlalchemy import (
    Table,
    Column,
    String,
    Text,
    Integer,
    Float,
    Boolean,
    DateTime,
    ForeignKey,
    Enum as SAEnum,
    MetaData,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID as PGUUID, insert as pg_insert

logger = logging.getLogger("codearena.judge")

metadata = MetaData()

# Database table mappings for Judge
submissions_tbl = Table(
    "submissions",
    metadata,
    Column("id", PGUUID(as_uuid=True), primary_key=True),
    Column("numeric_id", Integer),
    Column("user_id", PGUUID(as_uuid=True)),
    Column("problem_id", PGUUID(as_uuid=True)),
    Column("language", String(32)),
    Column("source_code", Text),
    Column("status", String(32)),
    Column("verdict", String(32)),
    Column("execution_time_ms", Float),
    Column("peak_memory_kb", Float),
    Column("passed_tests", Integer),
    Column("total_tests", Integer),
    Column("compiler_output", Text),
    Column("error_message", Text),
    Column("created_at", DateTime(timezone=True)),
    Column("updated_at", DateTime(timezone=True)),
)

test_cases_tbl = Table(
    "test_cases",
    metadata,
    Column("id", PGUUID(as_uuid=True), primary_key=True),
    Column("problem_id", PGUUID(as_uuid=True)),
    Column("input_data", Text),
    Column("expected_output", Text),
    Column("order_index", Integer),
    Column("is_sample", Boolean),
    Column("created_at", DateTime(timezone=True)),
)

submission_test_results_tbl = Table(
    "submission_test_results",
    metadata,
    Column("id", PGUUID(as_uuid=True), primary_key=True),
    Column("submission_id", PGUUID(as_uuid=True)),
    Column("test_case_id", PGUUID(as_uuid=True)),
    Column("test_number", Integer),
    Column("verdict", String(32)),
    Column("execution_time_ms", Float),
    Column("memory_kb", Float),
    Column("stdout_excerpt", Text),
    Column("stderr_excerpt", Text),
    Column("checker_message", Text),
    Column("created_at", DateTime(timezone=True)),
)

problems_tbl = Table(
    "problems",
    metadata,
    Column("id", PGUUID(as_uuid=True), primary_key=True),
    Column("code", String(32)),
    Column("title", String(255)),
    Column("time_limit_ms", Integer),
    Column("memory_limit_mb", Integer),
    Column("solved_count", Integer),
    Column("submission_count", Integer),
)

solved_problems_tbl = Table(
    "solved_problems",
    metadata,
    Column("id", PGUUID(as_uuid=True), primary_key=True),
    Column("user_id", PGUUID(as_uuid=True)),
    Column("problem_id", PGUUID(as_uuid=True)),
    Column("first_submission_id", PGUUID(as_uuid=True)),
    Column("solved_at", DateTime(timezone=True)),
)


class JudgeWorker:
    def __init__(self):
        self.engine = create_async_engine(
            settings.DATABASE_URL,
            pool_pre_ping=True,
            pool_size=10,
        )
        self.AsyncSession = async_sessionmaker(self.engine, expire_on_commit=False)
        self.redis: Optional[aioredis.Redis] = None
        self.running = True

        os.makedirs(settings.SANDBOX_BASE_DIR, exist_ok=True)

    async def start(self):
        logger.info("Initializing Judge Worker...")
        self.redis = aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
        )
        logger.info("Connected to Redis at %s", settings.REDIS_URL)

        while self.running:
            try:
                # Pop job from Redis queue with 2s timeout
                item = await self.redis.blpop(settings.SUBMISSION_QUEUE_NAME, timeout=2)
                if item:
                    _, payload_str = item
                    try:
                        job_data = json.loads(payload_str)
                        await self.process_submission(job_data)
                    except Exception as err:
                        logger.error("Failed to process submission job: %s", str(err), exc_info=True)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Judge worker loop error: %s", str(e))
                await asyncio.sleep(1)

    async def publish_event(self, submission_id: str, data: dict):
        if self.redis:
            channel = f"{settings.SUBMISSION_EVENT_CHANNEL_PREFIX}{submission_id}"
            await self.redis.publish(channel, json.dumps(data))

    async def process_submission(self, job_data: dict):
        submission_id = job_data.get("submission_id")
        if not submission_id:
            return

        logger.info("Starting evaluation for Submission %s", submission_id)
        sub_uuid = UUID(submission_id)

        async with self.AsyncSession() as session:
            # 1. Fetch submission and problem details
            stmt = select(submissions_tbl).where(submissions_tbl.c.id == sub_uuid)
            sub_res = await session.execute(stmt)
            submission = sub_res.mappings().one_or_none()
            if not submission:
                logger.warning("Submission %s not found in DB", submission_id)
                return

            prob_stmt = select(problems_tbl).where(problems_tbl.c.id == submission["problem_id"])
            prob_res = await session.execute(prob_stmt)
            problem = prob_res.mappings().one_or_none()
            if not problem:
                logger.warning("Problem %s not found for submission", submission["problem_id"])
                return

            # Fetch test cases ordered by order_index
            tc_stmt = (
                select(test_cases_tbl)
                .where(test_cases_tbl.c.problem_id == problem["id"])
                .order_by(test_cases_tbl.c.order_index.asc())
            )
            tc_res = await session.execute(tc_stmt)
            test_cases = tc_res.mappings().all()
            total_tests = len(test_cases)

            # 2. Update status -> COMPILING
            await session.execute(
                update(submissions_tbl)
                .where(submissions_tbl.c.id == sub_uuid)
                .values(
                    status="COMPILING",
                    total_tests=total_tests,
                    updated_at=datetime.now(timezone.utc),
                )
            )
            await session.commit()
            await self.publish_event(
                submission_id,
                {
                    "submission_id": submission_id,
                    "status": "COMPILING",
                    "verdict": None,
                    "passed_tests": 0,
                    "total_tests": total_tests,
                    "message": "Compiling source code...",
                },
            )

            # 3. Create isolated sandbox working directory
            work_dir = tempfile.mkdtemp(prefix=f"sub_{submission_id[:8]}_", dir=settings.SANDBOX_BASE_DIR)

            try:
                # 4. Compile / prepare code
                compile_success, compile_output, run_command = prepare_and_compile(
                    language=submission["language"],
                    source_code=submission["source_code"],
                    work_dir=work_dir,
                )

                if not compile_success:
                    logger.info("Compilation failed for Submission %s: %s", submission_id, compile_output)
                    await session.execute(
                        update(submissions_tbl)
                        .where(submissions_tbl.c.id == sub_uuid)
                        .values(
                            status="FINISHED",
                            verdict="COMPILATION_ERROR",
                            compiler_output=compile_output,
                            passed_tests=0,
                            updated_at=datetime.now(timezone.utc),
                        )
                    )
                    await session.commit()
                    await self.publish_event(
                        submission_id,
                        {
                            "submission_id": submission_id,
                            "status": "FINISHED",
                            "verdict": "COMPILATION_ERROR",
                            "passed_tests": 0,
                            "total_tests": total_tests,
                            "compiler_output": compile_output,
                            "message": "Compilation error",
                        },
                    )
                    return

                # 5. Update status -> RUNNING
                await session.execute(
                    update(submissions_tbl)
                    .where(submissions_tbl.c.id == sub_uuid)
                    .values(
                        status="RUNNING",
                        compiler_output=compile_output or None,
                        updated_at=datetime.now(timezone.utc),
                    )
                )
                await session.commit()

                # 6. Execute against test cases
                time_limit_ms = problem["time_limit_ms"] or settings.DEFAULT_TIME_LIMIT_MS
                memory_limit_mb = problem["memory_limit_mb"] or settings.DEFAULT_MEMORY_LIMIT_MB

                passed_tests = 0
                max_time_ms = 0.0
                peak_memory_kb = 0.0
                final_verdict = "ACCEPTED" if total_tests > 0 else "ACCEPTED"

                for idx, tc in enumerate(test_cases, start=1):
                    # Broadcast progress
                    await self.publish_event(
                        submission_id,
                        {
                            "submission_id": submission_id,
                            "status": "RUNNING",
                            "verdict": None,
                            "passed_tests": passed_tests,
                            "total_tests": total_tests,
                            "current_test": idx,
                            "message": f"Running test {idx}/{total_tests}...",
                        },
                    )

                    # Execute in sandbox
                    exec_res = run_in_sandbox(
                        command=run_command,
                        work_dir=work_dir,
                        stdin_data=tc["input_data"],
                        time_limit_ms=time_limit_ms,
                        memory_limit_mb=memory_limit_mb,
                    )

                    max_time_ms = max(max_time_ms, exec_res.execution_time_ms)
                    peak_memory_kb = max(peak_memory_kb, exec_res.peak_memory_kb)

                    test_verdict = exec_res.verdict
                    checker_msg = exec_res.checker_message

                    if test_verdict == "ACCEPTED":
                        # Compare output using standard checker
                        is_match, diff_msg = check_output(exec_res.stdout, tc["expected_output"])
                        if not is_match:
                            test_verdict = "WRONG_ANSWER"
                            checker_msg = diff_msg

                    # Record test result in DB
                    import uuid
                    await session.execute(
                        insert(submission_test_results_tbl).values(
                            id=uuid.uuid4(),
                            submission_id=sub_uuid,
                            test_case_id=tc["id"],
                            test_number=idx,
                            verdict=test_verdict,
                            execution_time_ms=exec_res.execution_time_ms,
                            memory_kb=exec_res.peak_memory_kb,
                            stdout_excerpt=exec_res.stdout[:5000] if exec_res.stdout else None,
                            stderr_excerpt=exec_res.stderr[:2000] if exec_res.stderr else None,
                            checker_message=checker_msg,
                            created_at=datetime.now(timezone.utc),
                        )
                    )

                    if test_verdict == "ACCEPTED":
                        passed_tests += 1
                    else:
                        final_verdict = test_verdict
                        break

                # 7. Finalize submission verdict
                await session.execute(
                    update(submissions_tbl)
                    .where(submissions_tbl.c.id == sub_uuid)
                    .values(
                        status="FINISHED",
                        verdict=final_verdict,
                        execution_time_ms=round(max_time_ms, 2),
                        peak_memory_kb=round(peak_memory_kb, 2),
                        passed_tests=passed_tests,
                        total_tests=total_tests,
                        updated_at=datetime.now(timezone.utc),
                    )
                )

                # 8. If ACCEPTED, record in solved_problems and update solved_count
                if final_verdict == "ACCEPTED":
                    import uuid
                    insert_stmt = (
                        pg_insert(solved_problems_tbl)
                        .values(
                            id=uuid.uuid4(),
                            user_id=submission["user_id"],
                            problem_id=submission["problem_id"],
                            first_submission_id=submission["id"],
                            solved_at=datetime.now(timezone.utc),
                        )
                        .on_conflict_do_nothing(index_elements=["user_id", "problem_id"])
                    )
                    await session.execute(insert_stmt)

                    # Update solved_count on problem
                    count_stmt = (
                        select(func.count(solved_problems_tbl.c.id))
                        .where(solved_problems_tbl.c.problem_id == submission["problem_id"])
                    )
                    cnt_res = await session.execute(count_stmt)
                    new_solved_count = cnt_res.scalar() or 0

                    await session.execute(
                        update(problems_tbl)
                        .where(problems_tbl.c.id == submission["problem_id"])
                        .values(solved_count=new_solved_count)
                    )

                await session.commit()

                # 9. Publish final event
                logger.info(
                    "Submission %s finished with verdict %s (%d/%d tests, %.1f ms, %.1f KB)",
                    submission_id,
                    final_verdict,
                    passed_tests,
                    total_tests,
                    max_time_ms,
                    peak_memory_kb,
                )
                await self.publish_event(
                    submission_id,
                    {
                        "submission_id": submission_id,
                        "status": "FINISHED",
                        "verdict": final_verdict,
                        "passed_tests": passed_tests,
                        "total_tests": total_tests,
                        "execution_time_ms": round(max_time_ms, 2),
                        "peak_memory_kb": round(peak_memory_kb, 2),
                        "message": f"Verdict: {final_verdict}",
                    },
                )

            finally:
                # Cleanup temporary sandbox directory
                if os.path.exists(work_dir):
                    try:
                        shutil.rmtree(work_dir, ignore_errors=True)
                    except Exception:
                        pass

    async def stop(self):
        logger.info("Stopping Judge Worker...")
        self.running = False
        if self.redis:
            await self.redis.close()
        await self.engine.dispose()
