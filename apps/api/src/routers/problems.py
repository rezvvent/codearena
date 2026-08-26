from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis
from src.core.database import get_db
from src.core.redis import get_redis
from src.core.dependencies import (
    get_current_user,
    get_optional_current_user,
)
from src.services.problem_service import ProblemService
from src.services.admin_service import AdminService
from src.services.submission_service import SubmissionService
from src.schemas import (
    ProblemCreate,
    ProblemAdminDetail,
    ProblemListItem,
    ProblemDetail,
    SubmissionCreate,
    SubmissionDetail,
    SolutionDraftRequest,
    SolutionDraftResponse,
)
from src.models import User

router = APIRouter(prefix="/problems", tags=["Problems"])


@router.post("", response_model=ProblemAdminDetail, status_code=status.HTTP_201_CREATED)
async def create_problem(
    data: ProblemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a public programming problem owned by the current user."""
    # Regular problem creation is always public. Admins retain draft controls
    # through the existing /admin/problems endpoint.
    public_data = data.model_copy(update={"is_published": True})
    return await AdminService.create_problem(
        db=db,
        creator_user_id=current_user.id,
        data=public_data,
    )


@router.get("", response_model=List[ProblemListItem])
async def list_problems(
    search: Optional[str] = Query(None, description="Search by problem code or title"),
    min_difficulty: Optional[int] = Query(None, ge=100, le=4000),
    max_difficulty: Optional[int] = Query(None, ge=100, le=4000),
    sort_by: str = Query("code", pattern="^(code|difficulty|solved_count|title)$"),
    sort_order: str = Query("asc", pattern="^(asc|desc)$"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Browse programming problems with search, difficulty filtering, sorting, and user status."""
    user_id = current_user.id if current_user else None
    return await ProblemService.list_problems(
        db=db,
        user_id=user_id,
        search=search,
        min_difficulty=min_difficulty,
        max_difficulty=max_difficulty,
        sort_by=sort_by,
        sort_order=sort_order,
        include_drafts=False,
    )


@router.get("/{id}", response_model=ProblemDetail)
async def get_problem(
    id: str,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get problem details and visible sample test cases by UUID or problem code (e.g. 'A' or '1001')."""
    user_id = current_user.id if current_user else None
    is_admin = current_user.role.value == "ADMIN" if current_user else False
    return await ProblemService.get_problem(
        db=db,
        identifier=id,
        user_id=user_id,
        is_admin=is_admin,
    )


@router.get("/{id}/draft", response_model=Optional[SolutionDraftResponse])
async def get_draft(
    id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get the user's previously autosaved code draft for this problem."""
    # Resolve problem to UUID
    problem = await ProblemService.get_problem(db, id, user_id=current_user.id)
    return await ProblemService.get_solution_draft(db, current_user.id, problem.id)


@router.put("/{id}/draft", response_model=SolutionDraftResponse)
async def save_draft(
    id: str,
    data: SolutionDraftRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Autosave the user's solution draft."""
    problem = await ProblemService.get_problem(db, id, user_id=current_user.id)
    return await ProblemService.save_solution_draft(
        db=db,
        user_id=current_user.id,
        problem_id=problem.id,
        language=data.language,
        source_code=data.source_code,
    )


@router.post("/{id}/submit", response_model=SubmissionDetail, status_code=status.HTTP_201_CREATED)
async def submit_solution(
    id: str,
    data: SubmissionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
):
    """Submit code solution for execution against hidden test cases."""
    problem = await ProblemService.get_problem(
        db, id, user_id=current_user.id, is_admin=(current_user.role.value == "ADMIN")
    )
    return await SubmissionService.create_submission(
        db=db,
        redis_client=redis_client,
        user=current_user,
        problem_id=problem.id,
        data=data,
    )
