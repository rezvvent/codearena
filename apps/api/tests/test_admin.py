import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from src.models import Problem, TestCase, User


@pytest.mark.asyncio
async def test_admin_authorization_and_crud(
    client: AsyncClient,
    user_token: str,
    admin_token: str,
):
    user_headers = {"Authorization": f"Bearer {user_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 1. Regular user forbidden from admin stats
    unauth_resp = await client.get("/api/admin/stats", headers=user_headers)
    assert unauth_resp.status_code == 403

    # 2. Admin can access stats
    stats_resp = await client.get("/api/admin/stats", headers=admin_headers)
    assert stats_resp.status_code == 200

    # 3. Admin creates a new problem
    create_resp = await client.post(
        "/api/admin/problems",
        headers=admin_headers,
        json={
            "code": "PROB_101",
            "title": "Multiply Numbers",
            "statement_md": "Calculate $a \\times b$.",
            "input_md": "Two numbers",
            "output_md": "Product",
            "difficulty": 1000,
            "time_limit_ms": 1000,
            "memory_limit_mb": 256,
            "is_published": True,
            "test_cases": [
                {
                    "input_data": "3 4\n",
                    "expected_output": "12\n",
                    "is_sample": True,
                    "order_index": 1,
                }
            ],
        },
    )
    assert create_resp.status_code == 201
    prob_id = create_resp.json()["id"]

    # 4. Admin adds hidden test case
    add_tc_resp = await client.post(
        f"/api/admin/problems/{prob_id}/tests",
        headers=admin_headers,
        json={
            "input_data": "100 200\n",
            "expected_output": "20000\n",
            "is_sample": False,
            "order_index": 2,
        },
    )
    assert add_tc_resp.status_code == 201
    tc_id = add_tc_resp.json()["id"]

    # 5. Admin updates test case
    update_tc_resp = await client.patch(
        f"/api/admin/tests/{tc_id}",
        headers=admin_headers,
        json={"expected_output": "20000\n"},
    )
    assert update_tc_resp.status_code == 200

    # 6. Admin bulk imports test cases
    bulk_resp = await client.post(
        f"/api/admin/problems/{prob_id}/tests/bulk",
        headers=admin_headers,
        json={
            "tests": [
                {"input_data": "5 5\n", "expected_output": "25\n", "is_sample": False},
                {"input_data": "0 10\n", "expected_output": "0\n", "is_sample": False},
            ]
        },
    )
    assert bulk_resp.status_code == 200
    assert len(bulk_resp.json()) == 2

    # 7. Admin updates problem
    update_prob_resp = await client.patch(
        f"/api/admin/problems/{prob_id}",
        headers=admin_headers,
        json={"difficulty": 1100},
    )
    assert update_prob_resp.status_code == 200
    assert update_prob_resp.json()["difficulty"] == 1100

    # 8. Admin deletes problem
    del_resp = await client.delete(f"/api/admin/problems/{prob_id}", headers=admin_headers)
    assert del_resp.status_code == 204
