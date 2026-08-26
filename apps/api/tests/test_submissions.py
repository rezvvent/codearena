import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from src.models import Problem, TestCase, User


@pytest.mark.asyncio
async def test_submission_creation_and_query(
    client: AsyncClient,
    db_session: AsyncSession,
    user_token: str,
    admin_user: User,
):
    # Setup problem
    p = Problem(
        code="SUB_PROB",
        title="Submission Test Problem",
        statement_md="Problem statement",
        input_md="Input",
        output_md="Output",
        difficulty=800,
        is_published=True,
        created_by_id=admin_user.id,
    )
    db_session.add(p)
    await db_session.commit()

    tc = TestCase(problem_id=p.id, input_data="8\n", expected_output="YES\n", is_sample=True, order_index=1)
    db_session.add(tc)
    await db_session.commit()

    headers = {"Authorization": f"Bearer {user_token}"}

    # 1. Submit solution
    sub_resp = await client.post(
        f"/api/problems/{p.code}/submit",
        headers=headers,
        json={
            "language": "python3",
            "source_code": "w = int(input())\nprint('YES' if w > 2 and w % 2 == 0 else 'NO')",
        },
    )
    assert sub_resp.status_code == 201
    sub_data = sub_resp.json()
    assert sub_data["status"] == "QUEUED"
    assert sub_data["numeric_id"] > 0
    sub_id = sub_data["id"]

    # 2. List submissions
    list_resp = await client.get("/api/submissions")
    assert list_resp.status_code == 200
    subs = list_resp.json()
    assert len(subs) >= 1
    assert any(s["id"] == sub_id for s in subs)

    # 3. Get submission details
    detail_resp = await client.get(f"/api/submissions/{sub_id}")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["problem_code"] == "SUB_PROB"
