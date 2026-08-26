from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from src.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    hash_token,
)
from src.core.config import settings
from src.models import (
    User,
    UserRole,
    RefreshSession,
    SolvedProblem,
    Submission,
    SubmissionVerdict,
    Problem,
)
from src.schemas import (
    UserRegisterRequest,
    UserProfileResponse,
    SolvedProblemInfo,
)


class AuthService:
    @staticmethod
    async def register(db: AsyncSession, data: UserRegisterRequest) -> User:
        """Register a new user after verifying unique username & email."""
        # Check existing username or email
        stmt = select(User).where(
            or_(User.username == data.username, User.email == data.email)
        )
        result = await db.execute(stmt)
        existing = result.scalar_one_or_none()
        if existing:
            if existing.username == data.username:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Username already taken",
                )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered",
            )

        hashed_password = get_password_hash(data.password)
        new_user = User(
            username=data.username,
            email=data.email,
            password_hash=hashed_password,
            role=UserRole.USER,
        )
        db.add(new_user)
        await db.commit()
        await db.refresh(new_user)
        return new_user

    @staticmethod
    async def authenticate(
        db: AsyncSession, username_or_email: str, password: str
    ) -> User:
        """Authenticate user credentials."""
        stmt = select(User).where(
            or_(
                User.username == username_or_email,
                User.email == username_or_email,
            )
        )
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if not user or not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid username/email or password",
            )
        return user

    @staticmethod
    async def create_session(
        db: AsyncSession,
        user: User,
        user_agent: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> Tuple[str, str]:
        """Create access and refresh tokens and persist session in PostgreSQL."""
        access_token = create_access_token(subject=str(user.id), role=user.role.value)
        refresh_token_raw = create_refresh_token()
        token_hashed = hash_token(refresh_token_raw)
        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        session = RefreshSession(
            user_id=user.id,
            token_hash=token_hashed,
            expires_at=expires_at,
            user_agent=user_agent[:500] if user_agent else None,
            ip_address=ip_address[:100] if ip_address else None,
        )
        db.add(session)
        await db.commit()

        return access_token, refresh_token_raw

    @staticmethod
    async def refresh_session(
        db: AsyncSession,
        refresh_token_raw: str,
        user_agent: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> Tuple[str, str, User]:
        """Validate refresh token, rotate session, and return new tokens."""
        token_hashed = hash_token(refresh_token_raw)
        stmt = (
            select(RefreshSession)
            .where(
                RefreshSession.token_hash == token_hashed,
                RefreshSession.revoked.is_(False),
                RefreshSession.expires_at > datetime.now(timezone.utc),
            )
        )
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token",
            )

        # Mark previous session as revoked (token rotation)
        session.revoked = True

        # Fetch user
        user_stmt = select(User).where(User.id == session.user_id)
        user_res = await db.execute(user_stmt)
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found",
            )

        # Issue new pair
        new_access_token = create_access_token(subject=str(user.id), role=user.role.value)
        new_refresh_raw = create_refresh_token()
        new_token_hash = hash_token(new_refresh_raw)
        new_expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        new_session = RefreshSession(
            user_id=user.id,
            token_hash=new_token_hash,
            expires_at=new_expires_at,
            user_agent=user_agent[:500] if user_agent else None,
            ip_address=ip_address[:100] if ip_address else None,
        )
        db.add(new_session)
        await db.commit()

        return new_access_token, new_refresh_raw, user

    @staticmethod
    async def revoke_session(db: AsyncSession, refresh_token_raw: str) -> None:
        """Revoke a refresh session on logout."""
        token_hashed = hash_token(refresh_token_raw)
        stmt = select(RefreshSession).where(RefreshSession.token_hash == token_hashed)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        if session:
            session.revoked = True
            await db.commit()

    @staticmethod
    async def get_profile(db: AsyncSession, username: str) -> UserProfileResponse:
        """Get full public profile with statistics and solved problems."""
        stmt = select(User).where(User.username == username)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User '{username}' not found",
            )

        # Solved problems count & list
        solved_stmt = (
            select(SolvedProblem, Problem)
            .join(Problem, SolvedProblem.problem_id == Problem.id)
            .where(SolvedProblem.user_id == user.id)
            .order_by(SolvedProblem.solved_at.desc())
        )
        solved_res = await db.execute(solved_stmt)
        solved_rows = solved_res.all()

        solved_problems = [
            SolvedProblemInfo(
                problem_id=p.id,
                code=p.code,
                title=p.title,
                difficulty=p.difficulty,
                solved_at=sp.solved_at,
            )
            for sp, p in solved_rows
        ]
        solved_count = len(solved_problems)

        # Total submissions
        sub_count_stmt = select(func.count(Submission.id)).where(Submission.user_id == user.id)
        sub_count_res = await db.execute(sub_count_stmt)
        submissions_count = sub_count_res.scalar() or 0

        # Success rate
        success_rate = 0.0
        if submissions_count > 0:
            ac_count_stmt = select(func.count(Submission.id)).where(
                Submission.user_id == user.id,
                Submission.verdict == SubmissionVerdict.ACCEPTED,
            )
            ac_res = await db.execute(ac_count_stmt)
            ac_count = ac_res.scalar() or 0
            success_rate = round((ac_count / submissions_count) * 100.0, 1)

        return UserProfileResponse(
            username=user.username,
            role=user.role,
            created_at=user.created_at,
            solved_count=solved_count,
            submissions_count=submissions_count,
            success_rate=success_rate,
            solved_problems=solved_problems,
        )
