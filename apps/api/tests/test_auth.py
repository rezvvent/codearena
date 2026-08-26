import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_and_login(client: AsyncClient):
    # 1. Register new user
    reg_resp = await client.post(
        "/api/auth/register",
        json={
            "username": "coder101",
            "email": "coder101@example.com",
            "password": "strongpassword123",
        },
    )
    assert reg_resp.status_code == 201
    data = reg_resp.json()
    assert "access_token" in data
    assert data["user"]["username"] == "coder101"
    assert data["user"]["role"] == "USER"
    assert "access_token" in reg_resp.cookies
    assert "refresh_token" in reg_resp.cookies

    # 2. Duplicate registration should fail
    dup_resp = await client.post(
        "/api/auth/register",
        json={
            "username": "coder101",
            "email": "different@example.com",
            "password": "strongpassword123",
        },
    )
    assert dup_resp.status_code == 400

    # 3. Login with credentials
    login_resp = await client.post(
        "/api/auth/login",
        json={
            "username_or_email": "coder101",
            "password": "strongpassword123",
        },
    )
    assert login_resp.status_code == 200
    assert "access_token" in login_resp.json()

    # 4. Verify /auth/me with cookies
    me_resp = await client.get("/api/auth/me", cookies=login_resp.cookies)
    assert me_resp.status_code == 200
    assert me_resp.json()["username"] == "coder101"

    # 5. Refresh token
    refresh_resp = await client.post("/api/auth/refresh", cookies=login_resp.cookies)
    assert refresh_resp.status_code == 200
    assert "access_token" in refresh_resp.json()

    # 6. Logout
    logout_resp = await client.post("/api/auth/logout", cookies=refresh_resp.cookies)
    assert logout_resp.status_code == 200
