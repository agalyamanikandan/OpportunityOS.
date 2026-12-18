"""PDF upload, text extraction, structured intelligence parsing, and sample PDF download."""

import json
import re
from pathlib import Path
from typing import List
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import Response

from app.config import UPLOAD_DIR
from app.database import db_session, utc_now_iso
from app.models import DocumentRecord, DocumentUploadResponse, OpportunityCreate
from app.services.agent_engine import run_agentic_analysis
from app.services.pdf_service import (
    extract_skills_from_text,
    extract_text_from_pdf,
    generate_sample_opportunity_pdf,
    parse_opportunity_metadata,
    parse_resume_metadata,
)
from app.services.repository import (
    get_student_profile,
    insert_opportunity,
    row_to_document,
    row_to_opportunity,
    save_analysis,
)

router = APIRouter(prefix="/api/documents", tags=["Documents"])


@router.get("", response_model=List[DocumentRecord])
def list_documents():
    """List previously uploaded and extracted PDF documents."""
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM documents ORDER BY id DESC").fetchall()
        return [row_to_document(r) for r in rows]


@router.delete("/{document_id}")
def delete_document(document_id: int):
    """Delete an uploaded document record and remove its stored PDF file if present."""
    with db_session() as conn:
        row = conn.execute(
            "SELECT stored_path FROM documents WHERE id = ?", (document_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Document not found")
        stored_path = Path(row["stored_path"])
        conn.execute("DELETE FROM documents WHERE id = ?", (document_id,))
    if stored_path.exists():
        stored_path.unlink(missing_ok=True)
    return {"deleted": True, "document_id": document_id}


@router.get("/sample-pdf")
def download_sample_pdf():
    """Generate and return a sample Opportunity Brochure PDF for instant testing."""
    pdf_bytes = generate_sample_opportunity_pdf()
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="Sample_AI_Fellowship_2027.pdf"'
        },
    )


@router.post("/upload", response_model=DocumentUploadResponse, status_code=201)
async def upload_and_extract_pdf(
    file: UploadFile = File(...),
    doc_type: str = Form(default="opportunity"),
):
    """Upload a PDF (opportunity call or student resume), extract text, and run agentic analysis."""
    filename = Path(file.filename or "uploaded.pdf").name
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files (.pdf) are supported.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded PDF file is empty.")

    try:
        extracted_text, page_count, word_count = extract_text_from_pdf(raw_bytes)
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Unable to read PDF content: {exc}",
        ) from exc

    if not extracted_text:
        extracted_text = "[No selectable text found in PDF — document may be scanned images.]"

    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", filename)
    timestamp_tag = utc_now_iso().replace(":", "-")
    stored_path = UPLOAD_DIR / f"{timestamp_tag}_{safe_name}"
    stored_path.write_bytes(raw_bytes)

    doc_type_clean = "resume" if doc_type.lower() == "resume" else "opportunity"
    detected_skills = extract_skills_from_text(extracted_text)

    if doc_type_clean == "opportunity":
        metadata = parse_opportunity_metadata(extracted_text)
        profile_suggestions = None
    else:
        metadata = parse_resume_metadata(extracted_text)
        profile_suggestions = metadata

    now = utc_now_iso()
    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO documents (
                filename, stored_path, doc_type, page_count, word_count,
                extracted_text, detected_skills, detected_metadata,
                linked_opportunity_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                filename,
                str(stored_path),
                doc_type_clean,
                page_count,
                word_count,
                extracted_text,
                json.dumps(detected_skills),
                json.dumps(metadata),
                None,
                now,
            ),
        )
        doc_id = cur.lastrowid

    created_opp = None
    analysis = None

    if doc_type_clean == "opportunity":
        opp_payload = OpportunityCreate(
            title=metadata.get("title", filename.replace(".pdf", "")),
            organization=metadata.get("organization", "Uploaded Organization"),
            category=metadata.get("category", "Internship"),
            work_mode=metadata.get("work_mode", "Remote"),
            location=metadata.get("location", "Global / Remote"),
            deadline=metadata.get("deadline", "2027-03-31"),
            stipend_or_award=metadata.get("stipend_or_award", "See Document"),
            description=extracted_text[:1800],
            eligibility_text=metadata.get("eligibility_text", ""),
            required_skills=metadata.get("required_skills", detected_skills[:6]),
            preferred_skills=metadata.get("preferred_skills", []),
            min_gpa_4=metadata.get("min_gpa_4"),
            eligible_years=metadata.get("eligible_years", [2026, 2027, 2028]),
            eligible_degrees=metadata.get("eligible_degrees", ["Bachelor's", "Master's"]),
            source="pdf_upload",
            document_id=doc_id,
        )
        with db_session() as conn:
            created_opp = insert_opportunity(conn, opp_payload)
            conn.execute(
                "UPDATE documents SET linked_opportunity_id = ? WHERE id = ?",
                (created_opp.id, doc_id),
            )
            student = get_student_profile(conn)

        analysis = await run_agentic_analysis(student, created_opp)
        with db_session() as conn:
            save_analysis(conn, analysis)
            opp_row = conn.execute(
                "SELECT * FROM opportunities WHERE id = ?", (created_opp.id,)
            ).fetchone()
            created_opp = row_to_opportunity(conn, opp_row)

    with db_session() as conn:
        doc_row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
        doc_record = row_to_document(doc_row)

    return DocumentUploadResponse(
        document=doc_record,
        created_opportunity=created_opp,
        analysis=analysis,
        extracted_profile_suggestions=profile_suggestions,
    )
