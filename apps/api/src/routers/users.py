from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.services.auth_service import AuthService
from src.schemas import UserProfileResponse

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/{username}", response_model=UserProfileResponse)
async def get_user_profile(
    username: str,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve public profile for a user including solved problems list and stats."""
    return await AuthService.get_profile(db=db, username=username)
