"""End-to-end integration tests for SQLite persistence and 4-agent swarm coordination."""

import os
import tempfile
import unittest
from fastapi.testclient import TestClient

from app.main import app
from app.services.database_service import get_db


class TestSwarmOperations(unittest.TestCase):
    """Verify full relief request -> hazard-avoiding route -> delivery -> inventory flow."""

    def setUp(self) -> None:
        self._tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self._tmp.close()
        db = get_db()
        db.db_path = self._tmp.name
        db.reset_for_tests()
        self.client = TestClient(app)

        login = self.client.post(
            "/api/auth/login",
            json={"email": "coordinator@relief.org", "password": "relief123"},
        )
        self.token = login.json()["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}

    def tearDown(self) -> None:
        if os.path.exists(self._tmp.name):
            os.remove(self._tmp.name)

    def test_swarm_coordinates_and_confirms_delivery(self) -> None:
        res = self.client.post("/api/swarm/coordinate", headers=self.headers)
        self.assertEqual(res.status_code, 200)
        orders = res.json()
        self.assertEqual(len(orders), 2)

        water_order = next(o for o in orders if o["supply_type"] == "water")
        self.assertTrue(water_order["hazard_avoided"])
        self.assertEqual(len(water_order["route_waypoints"]), 3)

        deliv = self.client.post(
            f"/api/dispatches/{water_order['id']}/deliver",
            headers=self.headers,
        )
        self.assertEqual(deliv.status_code, 200)
        dash = self.client.get("/api/dashboard").json()
        water_sup = next(s for s in dash["suppliers"] if s["id"] == "sup_1")
        self.assertEqual(water_sup["available_units"], 3900)

    def test_weather_and_disaster_endpoints_report_honest_status(self) -> None:
        w = self.client.get("/api/weather")
        self.assertEqual(w.status_code, 200)
        self.assertIn("live", w.json())
        self.assertIn("source", w.json())

        d = self.client.get("/api/disasters/live")
        self.assertEqual(d.status_code, 200)
        self.assertIn("live", d.json())
        self.assertIn("events", d.json())

    def test_create_request_and_restock_supplier(self) -> None:
        req_res = self.client.post(
            "/api/requests",
            headers=self.headers,
            json={
                "zone_name": "LB Nagar Relief Camp",
                "lat": 17.3457,
                "lng": 78.5522,
                "supply_type": "food",
                "quantity_units": 400,
                "severity": "critical",
                "notes": "Urgent food packets for 400 evacuees.",
            },
        )
        self.assertEqual(req_res.status_code, 201)

        restock = self.client.post(
            "/api/suppliers/sup_3/restock",
            headers=self.headers,
            json={"units_delta": 500},
        )
        self.assertEqual(restock.status_code, 200)
        self.assertEqual(restock.json()["available_units"], 6500)

    def test_update_request_status_and_delete_request(self) -> None:
        # Dispatch seeded requests first
        coord = self.client.post("/api/swarm/coordinate", headers=self.headers)
        self.assertEqual(coord.status_code, 200)
        orders = coord.json()
        self.assertGreaterEqual(len(orders), 1)
        req_id = orders[0]["request_id"]

        # Authority updates request status directly to delivered
        patch_res = self.client.patch(
            f"/api/requests/{req_id}/status",
            headers=self.headers,
            json={"status": "delivered"},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["status"], "delivered")

        dash = self.client.get("/api/dashboard").json()
        linked_dispatch = next(d for d in dash["dispatches"] if d["request_id"] == req_id)
        self.assertEqual(linked_dispatch["status"], "delivered")

        # Authority deletes request and frees linked vehicle/dispatches
        del_res = self.client.delete(f"/api/requests/{req_id}", headers=self.headers)
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(del_res.json()["status"], "deleted")

        dash_after = self.client.get("/api/dashboard").json()
        self.assertFalse(any(r["id"] == req_id for r in dash_after["requests"]))
        self.assertFalse(any(d["request_id"] == req_id for d in dash_after["dispatches"]))

        # Viewer role cannot update or delete requests
        viewer_login = self.client.post(
            "/api/auth/login",
            json={"email": "viewer@relief.org", "password": "view123"},
        )
        viewer_hdrs = {"Authorization": f"Bearer {viewer_login.json()['access_token']}"}
        self.assertEqual(
            self.client.delete(f"/api/requests/{req_id}", headers=viewer_hdrs).status_code,
            403,
        )
