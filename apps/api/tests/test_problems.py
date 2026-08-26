import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from src.models import Problem, TestCase, User


@pytest.mark.asyncio
async def test_problem_listing_and_filtering(
    client: AsyncClient, db_session: AsyncSession, admin_user: User
):
    # Seed test problems
    p1 = Problem(
        code="A",
        title="Sum of Two",
        statement_md="Add $a$ and $b$.",
        input_md="$a, b$",
        output_md="$a + b$",
        difficulty=800,
        is_published=True,
        created_by_id=admin_user.id,
    )
    p2 = Problem(
        code="B",
        title="Hard Graph",
        statement_md="Find cycle.",
        input_md="Vertices",
        output_md="YES/NO",
        difficulty=1600,
        is_published=True,
        created_by_id=admin_user.id,
    )
    p3 = Problem(
        code="C",
        title="Draft Problem",
        statement_md="Secret",
        input_md="Secret",
        output_md="Secret",
        difficulty=1200,
        is_published=False,
        created_by_id=admin_user.id,
    )
    db_session.add_all([p1, p2, p3])
    await db_session.commit()

    # Add sample and hidden test case for P1
    tc1 = TestCase(problem_id=p1.id, input_data="2 3\n", expected_output="5\n", is_sample=True, order_index=1)
    tc2 = TestCase(problem_id=p1.id, input_data="10 20\n", expected_output="30\n", is_sample=False, order_index=2)
    db_session.add_all([tc1, tc2])
    await db_session.commit()

    # 1. List problems - public should only see published (A, B)
    resp = await client.get("/api/problems")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 2
    codes = [item["code"] for item in data]
    assert "A" in codes
    assert "B" in codes
    assert "C" not in codes

    # 2. Filter by difficulty
    resp_diff = await client.get("/api/problems?min_difficulty=1500")
    assert resp_diff.status_code == 200
    assert len(resp_diff.json()) == 1
    assert resp_diff.json()[0]["code"] == "B"

    # 3. Search by title
    resp_search = await client.get("/api/problems?search=Sum")
    assert resp_search.status_code == 200
    assert len(resp_search.json()) == 1
    assert resp_search.json()[0]["code"] == "A"

    # 4. View problem details - only sample test case should be returned
    resp_detail = await client.get(f"/api/problems/{p1.code}")
    assert resp_detail.status_code == 200
    detail_data = resp_detail.json()
    assert detail_data["title"] == "Sum of Two"
    assert len(detail_data["samples"]) == 1
    assert detail_data["samples"][0]["input_data"] == "2 3\n"


@pytest.mark.asyncio
async def test_solution_draft_autosave(
    client: AsyncClient, db_session: AsyncSession, regular_user: User, user_token: str, admin_user: User
):
    # Create problem
    p = Problem(
        code="D",
        title="Draft Test Problem",
        statement_md="Statement",
        input_md="Input",
        output_md="Output",
        difficulty=900,
        is_published=True,
        created_by_id=admin_user.id,
    )
    db_session.add(p)
    await db_session.commit()

    headers = {"Authorization": f"Bearer {user_token}"}

    # 1. Initially no draft
    get_resp = await client.get(f"/api/problems/{p.code}/draft", headers=headers)
    assert get_resp.status_code == 200
    assert get_resp.json() is None

    # 2. Save draft
    save_resp = await client.put(
        f"/api/problems/{p.code}/draft",
        headers=headers,
        json={
            "language": "cpp20",
            "source_code": "#include <iostream>\nint main() { return 0; }",
        },
    )
    assert save_resp.status_code == 200
    assert save_resp.json()["language"] == "cpp20"

    # 3. Get draft back
    get_resp2 = await client.get(f"/api/problems/{p.code}/draft", headers=headers)
    assert get_resp2.status_code == 200
    assert "iostream" in get_resp2.json()["source_code"]


@pytest.mark.asyncio
async def test_regular_user_can_create_problem(
    client: AsyncClient,
    db_session: AsyncSession,
    regular_user: User,
    user_token: str,
):
    payload = {
        "code": "USER-SUM",
        "title": "User Sum",
        "statement_md": "Add two integers.",
        "input_md": "Two integers $a$ and $b$.",
        "output_md": "Their sum.",
        "difficulty": 800,
        "time_limit_ms": 1000,
        "memory_limit_mb": 256,
        "is_published": False,
        "test_cases": [
            {
                "input_data": "2 3\n",
                "expected_output": "5\n",
                "is_sample": True,
                "order_index": 1,
            },
            {
                "input_data": "10 20\n",
                "expected_output": "30\n",
                "is_sample": False,
                "order_index": 2,
            },
        ],
    }
    headers = {"Authorization": f"Bearer {user_token}"}

    response = await client.post("/api/problems", headers=headers, json=payload)

    assert response.status_code == 201
    data = response.json()
    assert data["code"] == "USER-SUM"
    assert data["is_published"] is True
    assert len(data["test_cases"]) == 2

    problem = (
        await db_session.execute(select(Problem).where(Problem.code == "USER-SUM"))
    ).scalar_one()
    assert problem.created_by_id == regular_user.id

    public_response = await client.get("/api/problems/USER-SUM")
    assert public_response.status_code == 200
    assert len(public_response.json()["samples"]) == 1


@pytest.mark.asyncio
async def test_problem_creation_requires_authentication(client: AsyncClient):
    response = await client.post(
        "/api/problems",
        json={
            "code": "NO-AUTH",
            "title": "Unauthorized",
            "statement_md": "Statement",
            "input_md": "Input",
            "output_md": "Output",
        },
    )

    assert response.status_code == 401
