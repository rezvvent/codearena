import json
from typing import List, Optional, Tuple
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, or_, delete
import redis.asyncio as aioredis
from src.core.config import settings
from src.models import (
    User,
    UserRole,
    Problem,
    Submission,
    SubmissionTestResult,
    SubmissionStatus,
    SubmissionVerdict,
    SubmissionLanguage,
    TestCase,
)
from src.schemas import (
    SubmissionCreate,
    SubmissionListItem,
    SubmissionDetail,
    SubmissionTestResultResponse,
)


class SubmissionService:
    @staticmethod
    async def create_submission(
        db: AsyncSession,
        redis_client: aioredis.Redis,
        user: User,
        problem_id: UUID,
        data: SubmissionCreate,
    ) -> SubmissionDetail:
        """Create a new solution submission and enqueue it for judge evaluation."""
        # 1. Check problem existence
        stmt = select(Problem).where(Problem.id == problem_id)
        res = await db.execute(stmt)
        problem = res.scalar_one_or_none()
        if not problem:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Problem not found",
            )
        if not problem.is_published and user.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Problem is not accessible",
            )

        # 2. Check source code size limit
        code_bytes = len(data.source_code.encode("utf-8"))
        if code_bytes > settings.MAX_SOURCE_CODE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Source code exceeds maximum allowed size ({settings.MAX_SOURCE_CODE_BYTES // 1024} KB)",
            )

        # 3. Calculate next numeric_id
        max_num_stmt = select(func.coalesce(func.max(Submission.numeric_id), 0))
        max_num_res = await db.execute(max_num_stmt)
        next_num_id = (max_num_res.scalar() or 0) + 1

        # 4. Count total test cases for problem
        tc_count_stmt = select(func.count(TestCase.id)).where(TestCase.problem_id == problem.id)
        tc_count_res = await db.execute(tc_count_stmt)
        total_tests = tc_count_res.scalar() or 0

        submission = Submission(
            numeric_id=next_num_id,
            user_id=user.id,
            problem_id=problem.id,
            language=data.language,
            source_code=data.source_code,
            status=SubmissionStatus.QUEUED,
            verdict=None,
            passed_tests=0,
            total_tests=total_tests,
        )
        db.add(submission)
        problem.submission_count += 1

        await db.commit()
        await db.refresh(submission)

        # 5. Enqueue to Redis
        job_payload = {
            "submission_id": str(submission.id),
            "language": submission.language.value,
            "problem_id": str(problem.id),
            "time_limit_ms": problem.time_limit_ms,
            "memory_limit_mb": problem.memory_limit_mb,
        }
        await redis_client.rpush(
            settings.SUBMISSION_QUEUE_NAME,
            json.dumps(job_payload),
        )

        # 6. Publish initial event
        event_channel = f"{settings.SUBMISSION_EVENT_CHANNEL_PREFIX}{submission.id}"
        await redis_client.publish(
            event_channel,
            json.dumps({
                "submission_id": str(submission.id),
                "status": submission.status.value,
                "verdict": None,
                "passed_tests": 0,
                "total_tests": total_tests,
                "message": "Submission queued in judge pipeline",
            }),
        )

        return SubmissionDetail(
            id=submission.id,
            numeric_id=submission.numeric_id,
            user_id=submission.user_id,
            username=user.username,
            problem_id=problem.id,
            problem_code=problem.code,
            problem_title=problem.title,
            language=submission.language,
            status=submission.status,
            verdict=submission.verdict,
            execution_time_ms=submission.execution_time_ms,
            peak_memory_kb=submission.peak_memory_kb,
            passed_tests=submission.passed_tests,
            total_tests=submission.total_tests,
            source_code=submission.source_code,
            compiler_output=submission.compiler_output,
            error_message=submission.error_message,
            test_results=[],
            created_at=submission.created_at,
        )

    @staticmethod
    async def get_submissions(
        db: AsyncSession,
        user_id: Optional[UUID] = None,
        username: Optional[str] = None,
        problem_id: Optional[UUID] = None,
        problem_code: Optional[str] = None,
        verdict: Optional[SubmissionVerdict] = None,
        page: int = 1,
        limit: int = 50,
    ) -> Tuple[List[SubmissionListItem], int]:
        """Fetch list of submissions with flexible filters and total count."""
        query = (
            select(Submission, User.username, Problem.code, Problem.title)
            .join(User, Submission.user_id == User.id)
            .join(Problem, Submission.problem_id == Problem.id)
        )

        if user_id:
            query = query.where(Submission.user_id == user_id)
        elif username:
            query = query.where(User.username == username)

        if problem_id:
            query = query.where(Submission.problem_id == problem_id)
        elif problem_code:
            query = query.where(Problem.code == problem_code)

        if verdict:
            query = query.where(Submission.verdict == verdict)

        # Count total
        count_query = select(func.count()).select_from(query.subquery())
        total_count = (await db.execute(count_query)).scalar() or 0

        # Pagination & Ordering
        offset = (page - 1) * limit
        query = query.order_by(Submission.created_at.desc()).offset(offset).limit(limit)

        result = await db.execute(query)
        rows = result.all()

        items = [
            SubmissionListItem(
                id=sub.id,
                numeric_id=sub.numeric_id,
                user_id=sub.user_id,
                username=uname,
                problem_id=sub.problem_id,
                problem_code=pcode,
                problem_title=ptitle,
                language=sub.language,
                status=sub.status,
                verdict=sub.verdict,
                execution_time_ms=sub.execution_time_ms,
                peak_memory_kb=sub.peak_memory_kb,
                passed_tests=sub.passed_tests,
                total_tests=sub.total_tests,
                created_at=sub.created_at,
            )
            for sub, uname, pcode, ptitle in rows
        ]

        return items, total_count

    @staticmethod
    async def get_submission_detail(
        db: AsyncSession,
        identifier: str,
        current_user: Optional[User] = None,
    ) -> SubmissionDetail:
        """Get complete submission detail with protected test result excerpts."""
        # Find by UUID or numeric_id
        is_uuid = False
        parsed_uuid = None
        try:
            parsed_uuid = UUID(identifier)
            is_uuid = True
        except ValueError:
            is_uuid = False

        if is_uuid:
            stmt = (
                select(Submission, User.username, Problem.code, Problem.title)
                .join(User, Submission.user_id == User.id)
                .join(Problem, Submission.problem_id == Problem.id)
                .where(Submission.id == parsed_uuid)
            )
        else:
            try:
                numeric_val = int(identifier.lstrip("#"))
                stmt = (
                    select(Submission, User.username, Problem.code, Problem.title)
                    .join(User, Submission.user_id == User.id)
                    .join(Problem, Submission.problem_id == Problem.id)
                    .where(Submission.numeric_id == numeric_val)
                )
            except ValueError:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Submission not found",
                )

        res = await db.execute(stmt)
        row = res.first()
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Submission not found",
            )

        submission, username, pcode, ptitle = row

        # Fetch test results with test case info
        tr_stmt = (
            select(SubmissionTestResult, TestCase.is_sample)
            .outerjoin(TestCase, SubmissionTestResult.test_case_id == TestCase.id)
            .where(SubmissionTestResult.submission_id == submission.id)
            .order_by(SubmissionTestResult.test_number.asc())
        )
        tr_res = await db.execute(tr_stmt)
        tr_rows = tr_res.all()

        is_admin = current_user is not None and current_user.role == UserRole.ADMIN

        test_results_response = []
        for tr, is_sample in tr_rows:
            # Conceal output excerpts for hidden test cases if not admin
            show_excerpts = is_admin or bool(is_sample)

            test_results_response.append(
                SubmissionTestResultResponse(
                    id=tr.id,
                    test_number=tr.test_number,
                    verdict=tr.verdict,
                    execution_time_ms=tr.execution_time_ms,
                    memory_kb=tr.memory_kb,
                    stdout_excerpt=tr.stdout_excerpt if show_excerpts else None,
                    stderr_excerpt=tr.stderr_excerpt if show_excerpts else None,
                    checker_message=tr.checker_message if show_excerpts else None,
                )
            )

        return SubmissionDetail(
            id=submission.id,
            numeric_id=submission.numeric_id,
            user_id=submission.user_id,
            username=username,
            problem_id=submission.problem_id,
            problem_code=pcode,
            problem_title=ptitle,
            language=submission.language,
            status=submission.status,
            verdict=submission.verdict,
            execution_time_ms=submission.execution_time_ms,
            peak_memory_kb=submission.peak_memory_kb,
            passed_tests=submission.passed_tests,
            total_tests=submission.total_tests,
            source_code=submission.source_code,
            compiler_output=submission.compiler_output,
            error_message=submission.error_message,
            test_results=test_results_response,
            created_at=submission.created_at,
        )

    @staticmethod
    async def rerun_submission(
        db: AsyncSession,
        redis_client: aioredis.Redis,
        submission_id: UUID,
    ) -> SubmissionDetail:
        """Re-queue an existing submission for testing."""
        stmt = (
            select(Submission, Problem)
            .join(Problem, Submission.problem_id == Problem.id)
            .where(Submission.id == submission_id)
        )
        res = await db.execute(stmt)
        row = res.first()
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Submission not found",
            )

        submission, problem = row

        # Delete previous test results
        await db.execute(
            delete(SubmissionTestResult).where(SubmissionTestResult.submission_id == submission.id)
        )

        # Count total test cases for problem
        tc_count_stmt = select(func.count(TestCase.id)).where(TestCase.problem_id == problem.id)
        tc_count_res = await db.execute(tc_count_stmt)
        total_tests = tc_count_res.scalar() or 0

        # Reset submission status
        submission.status = SubmissionStatus.QUEUED
        submission.verdict = None
        submission.passed_tests = 0
        submission.total_tests = total_tests
        submission.execution_time_ms = None
        submission.peak_memory_kb = None
        submission.compiler_output = None
        submission.error_message = None

        await db.commit()
        await db.refresh(submission)

        # Re-enqueue
        job_payload = {
            "submission_id": str(submission.id),
            "language": submission.language.value,
            "problem_id": str(problem.id),
            "time_limit_ms": problem.time_limit_ms,
            "memory_limit_mb": problem.memory_limit_mb,
        }
        await redis_client.rpush(
            settings.SUBMISSION_QUEUE_NAME,
            json.dumps(job_payload),
        )

        # Publish event
        event_channel = f"{settings.SUBMISSION_EVENT_CHANNEL_PREFIX}{submission.id}"
        await redis_client.publish(
            event_channel,
            json.dumps({
                "submission_id": str(submission.id),
                "status": submission.status.value,
                "verdict": None,
                "passed_tests": 0,
                "total_tests": total_tests,
                "message": "Submission re-queued",
            }),
        )

        return await SubmissionService.get_submission_detail(db, str(submission.id))
