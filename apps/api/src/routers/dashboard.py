from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from src.core.database import get_db
from src.core.dependencies import get_current_user
from src.services.auth_service import AuthService
from src.services.submission_service import SubmissionService
from src.services.problem_service import ProblemService
from src.schemas import (
    UserDashboardResponse,
    UserResponse,
)
from src.models import User, SubmissionVerdict, SolvedProblem

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("", response_model=UserDashboardResponse)
async def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve user dashboard summary, recent submissions, and recommended unsolved problems."""
    # Profile stats
    profile = await AuthService.get_profile(db, current_user.username)

    # Recent submissions by current user
    recent_subs, _ = await SubmissionService.get_submissions(
        db=db,
        user_id=current_user.id,
        page=1,
        limit=5,
    )

    # Recommended unsolved problems
    all_problems = await ProblemService.list_problems(
        db=db,
        user_id=current_user.id,
        sort_by="difficulty",
        sort_order="asc",
    )
    recommended = [p for p in all_problems if p.user_status != "SOLVED"][:5]

    return UserDashboardResponse(
        user=UserResponse.model_validate(current_user),
        solved_count=profile.solved_count,
        submissions_count=profile.submissions_count,
        success_rate=profile.success_rate,
        recent_submissions=recent_subs,
        recommended_problems=recommended,
    )
