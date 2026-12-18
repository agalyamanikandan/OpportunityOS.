"""Application tracking and AI-generated task checklist endpoints."""

from typing import List
from fastapi import APIRouter, HTTPException

from app.database import db_session, utc_now_iso
from app.models import (
    ApplicationCreate,
    ApplicationRecord,
    ApplicationTask,
    ApplicationUpdate,
    TaskCreate,
    TaskUpdate,
)
from app.services.agent_engine import run_agentic_analysis
from app.services.repository import (
    get_application_by_id,
    get_student_profile,
    list_applications,
    row_to_opportunity,
    row_to_task,
    save_analysis,
)

router = APIRouter(prefix="/api/applications", tags=["Applications"])


@router.get("", response_model=List[ApplicationRecord])
def get_all_applications():
    """List all tracked student applications with their task checklists."""
    with db_session() as conn:
        return list_applications(conn)


@router.post("", response_model=ApplicationRecord, status_code=201)
async def start_application(payload: ApplicationCreate):
    """Create (or return existing) tracked application and generate personalized tasks."""
    with db_session() as conn:
        opp_row = conn.execute(
            "SELECT * FROM opportunities WHERE id = ?", (payload.opportunity_id,)
        ).fetchone()
        if opp_row is None:
            raise HTTPException(status_code=404, detail="Opportunity not found")

        existing = conn.execute(
            "SELECT id FROM applications WHERE opportunity_id = ?",
            (payload.opportunity_id,),
        ).fetchone()
        if existing is not None:
            app_rec = get_application_by_id(conn, existing["id"])
            if app_rec:
                return app_rec

        opp = row_to_opportunity(conn, opp_row)
        student = get_student_profile(conn)

    analysis = opp.latest_analysis
    if analysis is None:
        analysis = await run_agentic_analysis(student, opp)
        with db_session() as conn:
            save_analysis(conn, analysis)

    now = utc_now_iso()
    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO applications (opportunity_id, status, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (payload.opportunity_id, payload.status, payload.notes, now, now),
        )
        app_id = cur.lastrowid

        if payload.generate_tasks:
            for t in analysis.recommended_tasks:
                conn.execute(
                    """
                    INSERT INTO application_tasks (
                        application_id, title, description, priority, category,
                        estimated_hours, due_date, completed, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
                    """,
                    (
                        app_id,
                        t.title,
                        t.description,
                        t.priority,
                        t.category,
                        t.estimated_hours,
                        t.due_date,
                        now,
                    ),
                )
        app_rec = get_application_by_id(conn, app_id)
        assert app_rec is not None
        return app_rec


@router.patch("/{application_id}", response_model=ApplicationRecord)
def update_application(application_id: int, payload: ApplicationUpdate):
    """Update application pipeline status or notes."""
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM applications WHERE id = ?", (application_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Application not found")
        new_status = payload.status if payload.status is not None else row["status"]
        new_notes = payload.notes if payload.notes is not None else row["notes"]
        conn.execute(
            "UPDATE applications SET status = ?, notes = ?, updated_at = ? WHERE id = ?",
            (new_status, new_notes, utc_now_iso(), application_id),
        )
        app_rec = get_application_by_id(conn, application_id)
        assert app_rec is not None
        return app_rec


@router.delete("/{application_id}")
def delete_application(application_id: int):
    """Remove an application and its tasks."""
    with db_session() as conn:
        cur = conn.execute("DELETE FROM applications WHERE id = ?", (application_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Application not found")
    return {"deleted": True, "application_id": application_id}


@router.post("/{application_id}/tasks", response_model=ApplicationTask, status_code=201)
def add_application_task(application_id: int, payload: TaskCreate):
    """Add a custom task to an application."""
    now = utc_now_iso()
    with db_session() as conn:
        app_row = conn.execute(
            "SELECT id FROM applications WHERE id = ?", (application_id,)
        ).fetchone()
        if app_row is None:
            raise HTTPException(status_code=404, detail="Application not found")
        cur = conn.execute(
            """
            INSERT INTO application_tasks (
                application_id, title, description, priority, category,
                estimated_hours, due_date, completed, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (
                application_id,
                payload.title,
                payload.description,
                payload.priority,
                payload.category,
                payload.estimated_hours,
                payload.due_date,
                now,
            ),
        )
        conn.execute(
            "UPDATE applications SET updated_at = ? WHERE id = ?",
            (now, application_id),
        )
        row = conn.execute(
            "SELECT * FROM application_tasks WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
        return row_to_task(row)


@router.post("/{application_id}/regenerate-tasks", response_model=ApplicationRecord)
async def regenerate_tasks(application_id: int):
    """Append fresh AI-recommended tasks that are not already present on the application."""
    with db_session() as conn:
        app_row = conn.execute(
            "SELECT * FROM applications WHERE id = ?", (application_id,)
        ).fetchone()
        if app_row is None:
            raise HTTPException(status_code=404, detail="Application not found")
        opp_row = conn.execute(
            "SELECT * FROM opportunities WHERE id = ?", (app_row["opportunity_id"],)
        ).fetchone()
        opp = row_to_opportunity(conn, opp_row)
        student = get_student_profile(conn)
        existing_titles = {
            r["title"].strip().lower()
            for r in conn.execute(
                "SELECT title FROM application_tasks WHERE application_id = ?",
                (application_id,),
            ).fetchall()
        }

    analysis = await run_agentic_analysis(student, opp)
    now = utc_now_iso()
    with db_session() as conn:
        save_analysis(conn, analysis)
        for t in analysis.recommended_tasks:
            if t.title.strip().lower() not in existing_titles:
                conn.execute(
                    """
                    INSERT INTO application_tasks (
                        application_id, title, description, priority, category,
                        estimated_hours, due_date, completed, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
                    """,
                    (
                        application_id,
                        t.title,
                        t.description,
                        t.priority,
                        t.category,
                        t.estimated_hours,
                        t.due_date,
                        now,
                    ),
                )
        conn.execute(
            "UPDATE applications SET updated_at = ? WHERE id = ?",
            (now, application_id),
        )
        app_rec = get_application_by_id(conn, application_id)
        assert app_rec is not None
        return app_rec


@router.patch("/tasks/{task_id}", response_model=ApplicationTask)
def update_task(task_id: int, payload: TaskUpdate):
    """Toggle task completion or update task fields."""
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM application_tasks WHERE id = ?", (task_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Task not found")

        title = payload.title if payload.title is not None else row["title"]
        description = payload.description if payload.description is not None else row["description"]
        priority = payload.priority if payload.priority is not None else row["priority"]
        category = payload.category if payload.category is not None else row["category"]
        estimated_hours = (
            payload.estimated_hours
            if payload.estimated_hours is not None
            else row["estimated_hours"]
        )
        due_date = payload.due_date if payload.due_date is not None else row["due_date"]
        completed = (
            int(payload.completed) if payload.completed is not None else row["completed"]
        )

        conn.execute(
            """
            UPDATE application_tasks
            SET title = ?, description = ?, priority = ?, category = ?,
                estimated_hours = ?, due_date = ?, completed = ?
            WHERE id = ?
            """,
            (
                title,
                description,
                priority,
                category,
                estimated_hours,
                due_date,
                completed,
                task_id,
            ),
        )
        conn.execute(
            "UPDATE applications SET updated_at = ? WHERE id = ?",
            (utc_now_iso(), row["application_id"]),
        )
        updated = conn.execute(
            "SELECT * FROM application_tasks WHERE id = ?", (task_id,)
        ).fetchone()
        return row_to_task(updated)


@router.delete("/tasks/{task_id}")
def delete_task(task_id: int):
    """Delete a specific task."""
    with db_session() as conn:
        row = conn.execute(
            "SELECT application_id FROM application_tasks WHERE id = ?", (task_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Task not found")
        conn.execute("DELETE FROM application_tasks WHERE id = ?", (task_id,))
        conn.execute(
            "UPDATE applications SET updated_at = ? WHERE id = ?",
            (utc_now_iso(), row["application_id"]),
        )
    return {"deleted": True, "task_id": task_id}
