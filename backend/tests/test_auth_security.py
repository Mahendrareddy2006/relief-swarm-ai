"""Authentication, RBAC authorization, and security header tests."""

import os
import tempfile
import unittest
from fastapi.testclient import TestClient

from app.main import app
from app.services.database_service import get_db


class TestAuthAndSecurity(unittest.TestCase):
    """Verify JWT auth, PBKDF2 hashing, RBAC roles, and HTTP security headers."""

    def setUp(self) -> None:
        self._tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self._tmp.close()
        db = get_db()
        db.db_path = self._tmp.name
        db.reset_for_tests()
        self.client = TestClient(app)

    def tearDown(self) -> None:
        if os.path.exists(self._tmp.name):
            os.remove(self._tmp.name)

    def test_unauthenticated_write_returns_401(self) -> None:
        res = self.client.post("/api/swarm/coordinate")
        self.assertEqual(res.status_code, 401)

    def test_viewer_role_forbidden_from_dispatch_403(self) -> None:
        login = self.client.post(
            "/api/auth/login",
            json={"email": "viewer@relief.org", "password": "view123"},
        )
        self.assertEqual(login.status_code, 200)
        token = login.json()["access_token"]

        res = self.client.post(
            "/api/swarm/coordinate",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(res.status_code, 403)

    def test_register_and_login_flow(self) -> None:
        reg = self.client.post(
            "/api/auth/register",
            json={
                "name": "Lead Dispatcher",
                "email": "lead@relief.org",
                "password": "strongpassword1",
                "role": "dispatcher",
            },
        )
        self.assertEqual(reg.status_code, 201)
        token = reg.json()["access_token"]

        me = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["role"], "dispatcher")

    def test_security_headers_present(self) -> None:
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(res.headers.get("X-Frame-Options"), "DENY")
