from typing import List, Optional, Dict, Any
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from sqlalchemy.orm import selectinload
from src.models import (
    User,
    Problem,
    TestCase,
    Submission,
    SubmissionVerdict,
    AdminProblemDraft,
)
from src.schemas import (
    ProblemCreate,
    ProblemUpdate,
    ProblemAdminDetail,
    TestCaseCreate,
    TestCaseUpdate,
    TestCaseAdmin,
    AdminDraftResponse,
    AdminDashboardStats,
    SubmissionListItem,
)


class AdminService:
    @staticmethod
    async def create_problem(
        db: AsyncSession, creator_user_id: UUID, data: ProblemCreate
    ) -> ProblemAdminDetail:
        """Create a new problem with optional initial test cases."""
        # Check uniqueness of problem code
        stmt = select(Problem).where(Problem.code == data.code)
        res = await db.execute(stmt)
        if res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Problem code '{data.code}' already exists",
            )

        problem = Problem(
            code=data.code,
            title=data.title,
            statement_md=data.statement_md,
            input_md=data.input_md,
            output_md=data.output_md,
            notes_md=data.notes_md,
            difficulty=data.difficulty,
            time_limit_ms=data.time_limit_ms,
            memory_limit_mb=data.memory_limit_mb,
            is_published=data.is_published,
            created_by_id=creator_user_id,
        )
        db.add(problem)
        await db.flush()

        # Add test cases if provided
        test_case_models = []
        if data.test_cases:
            for idx, tc in enumerate(data.test_cases):
                test_case = TestCase(
                    problem_id=problem.id,
                    input_data=tc.input_data,
                    expected_output=tc.expected_output,
                    is_sample=tc.is_sample,
                    order_index=tc.order_index if tc.order_index > 0 else (idx + 1),
                )
                db.add(test_case)
                test_case_models.append(test_case)

        await db.commit()
        await db.refresh(problem)

        return await AdminService.get_problem_detail(db, problem.id)

    @staticmethod
    async def update_problem(
        db: AsyncSession, problem_id: UUID, data: ProblemUpdate
    ) -> ProblemAdminDetail:
        """Update problem metadata, limits, statements, or visibility."""
        stmt = select(Problem).where(Problem.id == problem_id)
        res = await db.execute(stmt)
        problem = res.scalar_one_or_none()
        if not problem:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Problem not found",
            )

        update_data = data.model_dump(exclude_unset=True)
        if "code" in update_data and update_data["code"] != problem.code:
            code_check = select(Problem).where(Problem.code == update_data["code"])
            code_res = await db.execute(code_check)
            if code_res.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Problem code '{update_data['code']}' already exists",
                )

        for field, val in update_data.items():
            setattr(problem, field, val)

        await db.commit()
        await db.refresh(problem)
        return await AdminService.get_problem_detail(db, problem.id)

    @staticmethod
    async def delete_problem(db: AsyncSession, problem_id: UUID) -> None:
        """Delete a problem and all associated test cases and submissions."""
        stmt = select(Problem).where(Problem.id == problem_id)
        res = await db.execute(stmt)
        problem = res.scalar_one_or_none()
        if not problem:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Problem not found",
            )
        await db.delete(problem)
        await db.commit()

    @staticmethod
    async def get_problem_detail(db: AsyncSession, problem_id: UUID) -> ProblemAdminDetail:
        """Get full problem detail including all hidden test cases for administrators."""
        stmt = select(Problem).where(Problem.id == problem_id)
        res = await db.execute(stmt)
        problem = res.scalar_one_or_none()
        if not problem:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Problem not found",
            )

        tc_stmt = select(TestCase).where(TestCase.problem_id == problem.id).order_by(TestCase.order_index.asc())
        tc_res = await db.execute(tc_stmt)
        test_cases = tc_res.scalars().all()

        return ProblemAdminDetail(
            id=problem.id,
            code=problem.code,
            title=problem.title,
            statement_md=problem.statement_md,
            input_md=problem.input_md,
            output_md=problem.output_md,
            notes_md=problem.notes_md,
            difficulty=problem.difficulty,
            time_limit_ms=problem.time_limit_ms,
            memory_limit_mb=problem.memory_limit_mb,
            is_published=problem.is_published,
            solved_count=problem.solved_count,
            submission_count=problem.submission_count,
            test_cases=[
                TestCaseAdmin(
                    id=t.id,
                    problem_id=t.problem_id,
                    input_data=t.input_data,
                    expected_output=t.expected_output,
                    is_sample=t.is_sample,
                    order_index=t.order_index,
                    created_at=t.created_at,
                )
                for t in test_cases
            ],
            created_at=problem.created_at,
            updated_at=problem.updated_at,
        )

    @staticmethod
    async def add_test_case(
        db: AsyncSession, problem_id: UUID, data: TestCaseCreate
    ) -> TestCaseAdmin:
        """Add a single test case to a problem."""
        stmt = select(Problem).where(Problem.id == problem_id)
        res = await db.execute(stmt)
        if not res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Problem not found",
            )

        # Compute next order_index if not set
        if data.order_index <= 0:
            count_stmt = select(func.count(TestCase.id)).where(TestCase.problem_id == problem_id)
            count_res = await db.execute(count_stmt)
            next_idx = (count_res.scalar() or 0) + 1
        else:
            next_idx = data.order_index

        test_case = TestCase(
            problem_id=problem_id,
            input_data=data.input_data,
            expected_output=data.expected_output,
            is_sample=data.is_sample,
            order_index=next_idx,
        )
        db.add(test_case)
        await db.commit()
        await db.refresh(test_case)

        return TestCaseAdmin(
            id=test_case.id,
            problem_id=test_case.problem_id,
            input_data=test_case.input_data,
            expected_output=test_case.expected_output,
            is_sample=test_case.is_sample,
            order_index=test_case.order_index,
            created_at=test_case.created_at,
        )

    @staticmethod
    async def update_test_case(
        db: AsyncSession, test_case_id: UUID, data: TestCaseUpdate
    ) -> TestCaseAdmin:
        """Update an existing test case."""
        stmt = select(TestCase).where(TestCase.id == test_case_id)
        res = await db.execute(stmt)
        test_case = res.scalar_one_or_none()
        if not test_case:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Test case not found",
            )

        update_data = data.model_dump(exclude_unset=True)
        for field, val in update_data.items():
            setattr(test_case, field, val)

        await db.commit()
        await db.refresh(test_case)

        return TestCaseAdmin(
            id=test_case.id,
            problem_id=test_case.problem_id,
            input_data=test_case.input_data,
            expected_output=test_case.expected_output,
            is_sample=test_case.is_sample,
            order_index=test_case.order_index,
            created_at=test_case.created_at,
        )

    @staticmethod
    async def delete_test_case(db: AsyncSession, test_case_id: UUID) -> None:
        """Delete a test case."""
        stmt = select(TestCase).where(TestCase.id == test_case_id)
        res = await db.execute(stmt)
        test_case = res.scalar_one_or_none()
        if not test_case:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Test case not found",
            )
        await db.delete(test_case)
        await db.commit()

    @staticmethod
    async def bulk_import_test_cases(
        db: AsyncSession, problem_id: UUID, tests: List[TestCaseCreate]
    ) -> List[TestCaseAdmin]:
        """Bulk import multiple test cases."""
        stmt = select(Problem).where(Problem.id == problem_id)
        res = await db.execute(stmt)
        if not res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Problem not found",
            )

        count_stmt = select(func.count(TestCase.id)).where(TestCase.problem_id == problem_id)
        count_res = await db.execute(count_stmt)
        current_count = count_res.scalar() or 0

        created_items = []
        for idx, t in enumerate(tests):
            order = t.order_index if t.order_index > 0 else (current_count + idx + 1)
            tc = TestCase(
                problem_id=problem_id,
                input_data=t.input_data,
                expected_output=t.expected_output,
                is_sample=t.is_sample,
                order_index=order,
            )
            db.add(tc)
            created_items.append(tc)

        await db.commit()
        for item in created_items:
            await db.refresh(item)

        return [
            TestCaseAdmin(
                id=c.id,
                problem_id=c.problem_id,
                input_data=c.input_data,
                expected_output=c.expected_output,
                is_sample=c.is_sample,
                order_index=c.order_index,
                created_at=c.created_at,
            )
            for c in created_items
        ]

    @staticmethod
    async def get_admin_draft(
        db: AsyncSession, user_id: UUID, problem_id: Optional[UUID] = None
    ) -> Optional[AdminDraftResponse]:
        """Retrieve admin draft for a problem or new creation."""
        stmt = select(AdminProblemDraft).where(
            AdminProblemDraft.user_id == user_id,
            AdminProblemDraft.problem_id == problem_id,
        )
        res = await db.execute(stmt)
        draft = res.scalar_one_or_none()
        if not draft:
            return None
        return AdminDraftResponse(
            id=draft.id,
            problem_id=draft.problem_id,
            draft_data=draft.draft_data,
            updated_at=draft.updated_at,
        )

    @staticmethod
    async def save_admin_draft(
        db: AsyncSession,
        user_id: UUID,
        draft_data: Dict[str, Any],
        problem_id: Optional[UUID] = None,
    ) -> AdminDraftResponse:
        """Upsert admin draft data."""
        stmt = select(AdminProblemDraft).where(
            AdminProblemDraft.user_id == user_id,
            AdminProblemDraft.problem_id == problem_id,
        )
        res = await db.execute(stmt)
        draft = res.scalar_one_or_none()
        if draft:
            draft.draft_data = draft_data
        else:
            draft = AdminProblemDraft(
                user_id=user_id,
                problem_id=problem_id,
                draft_data=draft_data,
            )
            db.add(draft)

        await db.commit()
        await db.refresh(draft)

        return AdminDraftResponse(
            id=draft.id,
            problem_id=draft.problem_id,
            draft_data=draft.draft_data,
            updated_at=draft.updated_at,
        )

    @staticmethod
    async def get_dashboard_stats(db: AsyncSession) -> AdminDashboardStats:
        """Get aggregate counts and recent activity for the admin dashboard."""
        total_users = (await db.execute(select(func.count(User.id)))).scalar() or 0
        total_problems = (await db.execute(select(func.count(Problem.id)))).scalar() or 0
        total_submissions = (await db.execute(select(func.count(Submission.id)))).scalar() or 0
        accepted_submissions = (
            await db.execute(
                select(func.count(Submission.id)).where(Submission.verdict == SubmissionVerdict.ACCEPTED)
            )
        ).scalar() or 0

        # Recent submissions
        recent_sub_stmt = (
            select(Submission, User.username, Problem.code, Problem.title)
            .join(User, Submission.user_id == User.id)
            .join(Problem, Submission.problem_id == Problem.id)
            .order_by(Submission.created_at.desc())
            .limit(10)
        )
        sub_res = await db.execute(recent_sub_stmt)
        recent_submissions = [
            SubmissionListItem(
                id=sub.id,
                numeric_id=sub.numeric_id,
                user_id=sub.user_id,
                username=username,
                problem_id=sub.problem_id,
                problem_code=code,
                problem_title=title,
                language=sub.language,
                status=sub.status,
                verdict=sub.verdict,
                execution_time_ms=sub.execution_time_ms,
                peak_memory_kb=sub.peak_memory_kb,
                passed_tests=sub.passed_tests,
                total_tests=sub.total_tests,
                created_at=sub.created_at,
            )
            for sub, username, code, title in sub_res.all()
        ]

        # Recent problems
        problems_stmt = select(Problem).order_by(Problem.created_at.desc()).limit(10)
        prob_res = await db.execute(problems_stmt)
        problems = prob_res.scalars().all()
        recent_problems = []
        for p in problems:
            recent_problems.append(await AdminService.get_problem_detail(db, p.id))

        return AdminDashboardStats(
            total_users=total_users,
            total_problems=total_problems,
            total_submissions=total_submissions,
            accepted_submissions=accepted_submissions,
            recent_submissions=recent_submissions,
            recent_problems=recent_problems,
        )
