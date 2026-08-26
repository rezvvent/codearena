from typing import List, Optional
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_, desc, asc, func
from sqlalchemy.orm import selectinload
from src.models import (
    Problem,
    TestCase,
    SolvedProblem,
    Submission,
    SolutionDraft,
)
from src.schemas import (
    ProblemListItem,
    ProblemDetail,
    TestCaseSample,
    SolutionDraftResponse,
)


class ProblemService:
    @staticmethod
    async def list_problems(
        db: AsyncSession,
        user_id: Optional[UUID] = None,
        search: Optional[str] = None,
        min_difficulty: Optional[int] = None,
        max_difficulty: Optional[int] = None,
        sort_by: str = "code",
        sort_order: str = "asc",
        include_drafts: bool = False,
    ) -> List[ProblemListItem]:
        """List problems with search, difficulty filtering, sorting, and user status."""
        query = select(Problem)

        if not include_drafts:
            query = query.where(Problem.is_published.is_(True))

        if search:
            search_term = f"%{search.strip()}%"
            query = query.where(
                or_(
                    Problem.code.ilike(search_term),
                    Problem.title.ilike(search_term),
                )
            )

        if min_difficulty is not None:
            query = query.where(Problem.difficulty >= min_difficulty)
        if max_difficulty is not None:
            query = query.where(Problem.difficulty <= max_difficulty)

        # Sorting
        order_col = getattr(Problem, sort_by, Problem.code)
        if sort_order.lower() == "desc":
            query = query.order_by(desc(order_col))
        else:
            query = query.order_by(asc(order_col))

        result = await db.execute(query)
        problems = result.scalars().all()

        # If user is logged in, find solved and attempted statuses
        user_solved_ids = set()
        user_attempted_ids = set()
        if user_id:
            solved_stmt = select(SolvedProblem.problem_id).where(SolvedProblem.user_id == user_id)
            solved_res = await db.execute(solved_stmt)
            user_solved_ids = set(solved_res.scalars().all())

            attempted_stmt = select(Submission.problem_id).where(Submission.user_id == user_id).distinct()
            attempted_res = await db.execute(attempted_stmt)
            user_attempted_ids = set(attempted_res.scalars().all())

        items = []
        for p in problems:
            user_status = None
            if p.id in user_solved_ids:
                user_status = "SOLVED"
            elif p.id in user_attempted_ids:
                user_status = "ATTEMPTED"

            items.append(
                ProblemListItem(
                    id=p.id,
                    code=p.code,
                    title=p.title,
                    difficulty=p.difficulty,
                    solved_count=p.solved_count,
                    submission_count=p.submission_count,
                    is_published=p.is_published,
                    user_status=user_status,
                )
            )
        return items

    @staticmethod
    async def get_problem(
        db: AsyncSession,
        identifier: str,
        user_id: Optional[UUID] = None,
        is_admin: bool = False,
    ) -> ProblemDetail:
        """Fetch problem by UUID or problem code with sample test cases."""
        # Check if identifier is UUID or code
        is_uuid = False
        parsed_uuid = None
        try:
            parsed_uuid = UUID(identifier)
            is_uuid = True
        except ValueError:
            is_uuid = False

        if is_uuid:
            stmt = select(Problem).where(Problem.id == parsed_uuid)
        else:
            stmt = select(Problem).where(Problem.code == identifier)

        if not is_admin:
            stmt = stmt.where(Problem.is_published.is_(True))

        result = await db.execute(stmt)
        problem = result.scalar_one_or_none()
        if not problem:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Problem not found",
            )

        # Fetch only sample test cases for public problem view
        samples_stmt = (
            select(TestCase)
            .where(TestCase.problem_id == problem.id, TestCase.is_sample.is_(True))
            .order_by(TestCase.order_index.asc())
        )
        samples_res = await db.execute(samples_stmt)
        samples = samples_res.scalars().all()

        user_status = None
        if user_id:
            solved_stmt = select(SolvedProblem).where(
                SolvedProblem.user_id == user_id,
                SolvedProblem.problem_id == problem.id,
            )
            solved_res = await db.execute(solved_stmt)
            if solved_res.scalar_one_or_none():
                user_status = "SOLVED"
            else:
                attempted_stmt = select(Submission).where(
                    Submission.user_id == user_id,
                    Submission.problem_id == problem.id,
                )
                attempted_res = await db.execute(attempted_stmt)
                if attempted_res.first():
                    user_status = "ATTEMPTED"

        return ProblemDetail(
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
            samples=[
                TestCaseSample(
                    id=s.id,
                    input_data=s.input_data,
                    expected_output=s.expected_output,
                    order_index=s.order_index,
                )
                for s in samples
            ],
            user_status=user_status,
            created_at=problem.created_at,
            updated_at=problem.updated_at,
        )

    @staticmethod
    async def get_solution_draft(
        db: AsyncSession, user_id: UUID, problem_id: UUID
    ) -> Optional[SolutionDraftResponse]:
        """Retrieve user's solution draft for a problem."""
        stmt = select(SolutionDraft).where(
            SolutionDraft.user_id == user_id,
            SolutionDraft.problem_id == problem_id,
        )
        result = await db.execute(stmt)
        draft = result.scalar_one_or_none()
        if not draft:
            return None
        return SolutionDraftResponse(
            problem_id=draft.problem_id,
            language=draft.language,
            source_code=draft.source_code,
            updated_at=draft.updated_at,
        )

    @staticmethod
    async def save_solution_draft(
        db: AsyncSession,
        user_id: UUID,
        problem_id: UUID,
        language: str,
        source_code: str,
    ) -> SolutionDraftResponse:
        """Upsert user solution draft with updated timestamp."""
        stmt = select(SolutionDraft).where(
            SolutionDraft.user_id == user_id,
            SolutionDraft.problem_id == problem_id,
        )
        result = await db.execute(stmt)
        draft = result.scalar_one_or_none()

        if draft:
            draft.language = language
            draft.source_code = source_code
        else:
            draft = SolutionDraft(
                user_id=user_id,
                problem_id=problem_id,
                language=language,
                source_code=source_code,
            )
            db.add(draft)

        await db.commit()
        await db.refresh(draft)

        return SolutionDraftResponse(
            problem_id=draft.problem_id,
            language=draft.language,
            source_code=draft.source_code,
            updated_at=draft.updated_at,
        )
