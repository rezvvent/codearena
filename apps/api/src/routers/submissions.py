import json
import asyncio
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, Request, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis
from src.core.database import get_db
from src.core.redis import get_redis_client
from src.core.config import settings
from src.core.dependencies import (
    get_current_user,
    get_optional_current_user,
)
from src.services.submission_service import SubmissionService
from src.schemas import (
    SubmissionListItem,
    SubmissionDetail,
)
from src.models import User, SubmissionVerdict

router = APIRouter(prefix="/submissions", tags=["Submissions"])


@router.get("", response_model=List[SubmissionListItem])
async def list_submissions(
    username: Optional[str] = Query(None),
    problem_code: Optional[str] = Query(None),
    verdict: Optional[SubmissionVerdict] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List submissions with filtering by username, problem, verdict, and pagination."""
    items, total = await SubmissionService.get_submissions(
        db=db,
        username=username,
        problem_code=problem_code,
        verdict=verdict,
        page=page,
        limit=limit,
    )
    return items


@router.get("/{id}", response_model=SubmissionDetail)
async def get_submission(
    id: str,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get submission details and test execution results."""
    return await SubmissionService.get_submission_detail(
        db=db,
        identifier=id,
        current_user=current_user,
    )


@router.get("/{id}/events")
async def stream_submission_events(
    id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Server-Sent Events (SSE) stream for real-time submission progress updates."""
    # First fetch submission to confirm it exists and get initial state
    submission = await SubmissionService.get_submission_detail(db=db, identifier=id)

    async def event_generator():
        # Emit initial current state immediately
        initial_payload = {
            "submission_id": str(submission.id),
            "status": submission.status.value,
            "verdict": submission.verdict.value if submission.verdict else None,
            "passed_tests": submission.passed_tests,
            "total_tests": submission.total_tests,
            "execution_time_ms": submission.execution_time_ms,
            "peak_memory_kb": submission.peak_memory_kb,
        }
        yield f"data: {json.dumps(initial_payload)}\n\n"

        # If already finished, close SSE stream
        if submission.status.value == "FINISHED":
            return

        redis = get_redis_client()
        pubsub = redis.pubsub()
        channel = f"{settings.SUBMISSION_EVENT_CHANNEL_PREFIX}{submission.id}"
        await pubsub.subscribe(channel)

        try:
            while True:
                if await request.is_disconnected():
                    break

                message = await pubsub.get_message(
                    ignore_subscribe_messages=True, timeout=1.0
                )
                if message and message.get("data"):
                    data_str = message["data"]
                    yield f"data: {data_str}\n\n"

                    # Check if event marked completion
                    try:
                        parsed = json.loads(data_str)
                        if parsed.get("status") == "FINISHED":
                            break
                    except Exception:
                        pass
                
                # Keep-alive heartbeat comment every few seconds if no message
                await asyncio.sleep(0.5)
        except asyncio.CancelledError:
            pass
        finally:
            await pubsub.unsubscribe(channel)
            await pubsub.close()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
