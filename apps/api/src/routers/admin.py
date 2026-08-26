from typing import List, Optional, Dict, Any
from uuid import UUID
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import redis.asyncio as aioredis
from src.core.database import get_db
from src.core.redis import get_redis
from src.core.dependencies import require_admin
from src.services.admin_service import AdminService
from src.services.problem_service import ProblemService
from src.services.submission_service import SubmissionService
from src.schemas import (
    ProblemCreate,
    ProblemUpdate,
    ProblemAdminDetail,
    TestCaseCreate,
    TestCaseUpdate,
    TestCaseAdmin,
    TestCaseBulkImport,
    AdminDraftRequest,
    AdminDraftResponse,
    AdminDashboardStats,
    SubmissionDetail,
    UserResponse,
)
from src.models import User

router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(require_admin)])


@router.get("/stats", response_model=AdminDashboardStats)
async def get_admin_stats(
    db: AsyncSession = Depends(get_db),
):
    """Retrieve platform aggregate statistics for admin dashboard."""
    return await AdminService.get_dashboard_stats(db=db)


@router.get("/problems", response_model=List[ProblemAdminDetail])
async def list_admin_problems(
    db: AsyncSession = Depends(get_db),
):
    """List all problems with full admin metadata and test case counts."""
    stmt = select(User.id)  # fetch problems
    all_problems = await ProblemService.list_problems(db, include_drafts=True)
    results = []
    for p in all_problems:
        detail = await AdminService.get_problem_detail(db, p.id)
        results.append(detail)
    return results


@router.post("/problems", response_model=ProblemAdminDetail, status_code=status.HTTP_201_CREATED)
async def create_problem(
    data: ProblemCreate,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Create a new programming problem with optional initial test cases."""
    return await AdminService.create_problem(
        db=db,
        creator_user_id=admin_user.id,
        data=data,
    )


@router.get("/problems/{id}", response_model=ProblemAdminDetail)
async def get_admin_problem(
    id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get complete problem specification including hidden test cases."""
    return await AdminService.get_problem_detail(db=db, problem_id=id)


@router.patch("/problems/{id}", response_model=ProblemAdminDetail)
async def update_problem(
    id: UUID,
    data: ProblemUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update problem configuration, limits, statements, or visibility."""
    return await AdminService.update_problem(
        db=db,
        problem_id=id,
        data=data,
    )


@router.delete("/problems/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_problem(
    id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Delete a problem and all associated test cases and submissions."""
    await AdminService.delete_problem(db=db, problem_id=id)
    return None


@router.post("/problems/{id}/tests", response_model=TestCaseAdmin, status_code=status.HTTP_201_CREATED)
async def add_test_case(
    id: UUID,
    data: TestCaseCreate,
    db: AsyncSession = Depends(get_db),
):
    """Add a test case to a problem."""
    return await AdminService.add_test_case(
        db=db,
        problem_id=id,
        data=data,
    )


@router.patch("/tests/{id}", response_model=TestCaseAdmin)
async def update_test_case(
    id: UUID,
    data: TestCaseUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a specific test case."""
    return await AdminService.update_test_case(
        db=db,
        test_case_id=id,
        data=data,
    )


@router.delete("/tests/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_test_case(
    id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Delete a specific test case."""
    await AdminService.delete_test_case(db=db, test_case_id=id)
    return None


@router.post("/problems/{id}/tests/bulk", response_model=List[TestCaseAdmin])
async def bulk_import_test_cases(
    id: UUID,
    data: TestCaseBulkImport,
    db: AsyncSession = Depends(get_db),
):
    """Bulk import multiple test cases at once."""
    return await AdminService.bulk_import_test_cases(
        db=db,
        problem_id=id,
        tests=data.tests,
    )


@router.get("/drafts", response_model=Optional[AdminDraftResponse])
async def get_admin_draft(
    problem_id: Optional[UUID] = Query(None),
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve saved admin draft for problem creation or editing."""
    return await AdminService.get_admin_draft(
        db=db,
        user_id=admin_user.id,
        problem_id=problem_id,
    )


@router.put("/drafts", response_model=AdminDraftResponse)
async def save_admin_draft(
    data: AdminDraftRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Autosave admin problem editor form draft."""
    return await AdminService.save_admin_draft(
        db=db,
        user_id=admin_user.id,
        draft_data=data.draft_data,
        problem_id=data.problem_id,
    )


@router.post("/submissions/{id}/rerun", response_model=SubmissionDetail)
async def rerun_submission(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
):
    """Re-evaluate an existing submission through the judge queue."""
    return await SubmissionService.rerun_submission(
        db=db,
        redis_client=redis_client,
        submission_id=id,
    )


@router.get("/users", response_model=List[UserResponse])
async def list_users(
    db: AsyncSession = Depends(get_db),
):
    """List all registered users on the platform."""
    stmt = select(User).order_by(User.created_at.desc())
    res = await db.execute(stmt)
    users = res.scalars().all()
    return [UserResponse.model_validate(u) for u in users]
