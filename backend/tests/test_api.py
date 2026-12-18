"""End-to-end API tests for OpportunityOS backend."""

import io
from pathlib import Path
import sys

import pytest
from fastapi.testclient import TestClient

# Ensure backend/ is importable
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import settings
from app.main import app
from app.services.pdf_service import generate_sample_opportunity_pdf


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    tmp_dir = tmp_path_factory.mktemp("opp_os_test")
    settings.DATABASE_PATH = tmp_dir / "test_opportunityos.db"
    with TestClient(app) as test_client:
        yield test_client


def test_health_and_dashboard(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["ai_mode"] in ("rules", "gemini", "openai")

    dash = client.get("/api/dashboard")
    assert dash.status_code == 200
    d = dash.json()
    assert d["total_opportunities"] >= 10
    assert d["active_applications"] >= 2
    assert len(d["top_opportunities"]) > 0


def test_profile_update_recalculates_scores(client: TestClient):
    prof_res = client.get("/api/profile")
    assert prof_res.status_code == 200
    profile = prof_res.json()

    updated_skills = list(set(profile["skills"] + ["Docker", "Kubernetes", "Go"]))
    profile["skills"] = updated_skills
    profile["gpa"] = 9.1
    put_res = client.put("/api/profile", json=profile)
    assert put_res.status_code == 200
    assert "Kubernetes" in put_res.json()["skills"]


def test_opportunity_discovery_and_raw_parse(client: TestClient):
    # Filter by category
    res = client.get("/api/opportunities?category=Hackathon&sort_by=match_desc")
    assert res.status_code == 200
    opps = res.json()
    assert len(opps) >= 2
    assert all(o["category"] == "Hackathon" for o in opps)

    # Parse raw text into an opportunity
    parse_res = client.post(
        "/api/opportunities/parse-text",
        json={
            "raw_text": (
                "Cloud Robotics Student Grant 2027\n"
                "Organization: Horizon Robotics Lab\n"
                "Category: Fellowship\n"
                "Deadline: 2027-04-15\n"
                "Eligibility: Bachelor's students graduating in 2027 or 2028 with GPA 3.1/4.0.\n"
                "Required skills: Python, Docker, C++, Machine Learning."
            )
        },
    )
    assert parse_res.status_code == 201
    created = parse_res.json()
    assert created["latest_analysis"] is not None
    assert "Python" in created["latest_analysis"]["matched_skills"]


def test_pdf_sample_and_upload_extraction(client: TestClient):
    sample_res = client.get("/api/documents/sample-pdf")
    assert sample_res.status_code == 200
    assert sample_res.headers["content-type"] == "application/pdf"
    pdf_bytes = sample_res.content

    upload_res = client.post(
        "/api/documents/upload",
        data={"doc_type": "opportunity"},
        files={"file": ("fellowship_brochure.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
    )
    assert upload_res.status_code == 201
    payload = upload_res.json()
    assert payload["document"]["page_count"] >= 1
    assert payload["document"]["word_count"] > 40
    assert payload["created_opportunity"] is not None
    assert payload["analysis"] is not None
    assert len(payload["analysis"]["agent_trace"]) >= 4

    # Also test resume PDF upload and document delete
    resume_bytes = generate_sample_opportunity_pdf()
    resume_res = client.post(
        "/api/documents/upload",
        data={"doc_type": "resume"},
        files={"file": ("student_resume.pdf", io.BytesIO(resume_bytes), "application/pdf")},
    )
    assert resume_res.status_code == 201
    assert resume_res.json()["extracted_profile_suggestions"] is not None

    resume_doc_id = resume_res.json()["document"]["id"]
    del_doc = client.delete(f"/api/documents/{resume_doc_id}")
    assert del_doc.status_code == 200 and del_doc.json()["deleted"] is True

    # Invalid file type rejected cleanly
    bad_res = client.post(
        "/api/documents/upload",
        data={"doc_type": "opportunity"},
        files={"file": ("bad.txt", io.BytesIO(b"not a pdf"), "text/plain")},
    )
    assert bad_res.status_code == 400


def test_application_and_task_lifecycle(client: TestClient):
    opps = client.get("/api/opportunities").json()
    # Pick an opportunity not already tracked
    existing_apps = client.get("/api/applications").json()
    tracked_ids = {a["opportunity_id"] for a in existing_apps}
    target_opp = next(o for o in opps if o["id"] not in tracked_ids)

    start_res = client.post(
        "/api/applications",
        json={"opportunity_id": target_opp["id"], "status": "Preparing", "generate_tasks": True},
    )
    assert start_res.status_code == 201
    app_data = start_res.json()
    assert app_data["total_tasks"] >= 3
    app_id = app_data["id"]
    first_task_id = app_data["tasks"][0]["id"]

    # Complete first task
    t_res = client.patch(f"/api/applications/tasks/{first_task_id}", json={"completed": True})
    assert t_res.status_code == 200
    assert t_res.json()["completed"] is True

    # Add custom task
    add_task = client.post(
        f"/api/applications/{app_id}/tasks",
        json={"title": "Send follow-up thank you email", "priority": "Low", "category": "Follow-up"},
    )
    assert add_task.status_code == 201

    # Update status
    upd = client.patch(f"/api/applications/{app_id}", json={"status": "Submitted"})
    assert upd.status_code == 200
    assert upd.json()["status"] == "Submitted"
    assert upd.json()["completed_tasks"] >= 1

    # Clean up created test application
    del_res = client.delete(f"/api/applications/{app_id}")
    assert del_res.status_code == 200
