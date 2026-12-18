"""PDF text extraction, metadata parsing, and sample PDF generation."""

import io
import re
from pathlib import Path
from typing import Dict, List, Tuple

from pypdf import PdfReader
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas


# Canonical skill dictionary with common aliases for reliable rules-based extraction
SKILL_CATALOG: Dict[str, List[str]] = {
    "Python": ["python", "py"],
    "TypeScript": ["typescript", "ts"],
    "JavaScript": ["javascript", "js", "ecmascript"],
    "React": ["react", "reactjs", "react.js"],
    "Next.js": ["next.js", "nextjs"],
    "FastAPI": ["fastapi"],
    "Node.js": ["node.js", "nodejs"],
    "SQL": ["sql", "sqlite", "postgresql", "postgres", "mysql"],
    "Machine Learning": ["machine learning", "ml", "scikit-learn", "sklearn"],
    "Deep Learning": ["deep learning", "pytorch", "tensorflow", "keras", "neural network"],
    "Generative AI": ["generative ai", "genai", "llm", "llms", "rag", "langchain", "openai", "gemini"],
    "Data Analysis": ["data analysis", "pandas", "numpy", "data science", "analytics"],
    "Docker": ["docker", "containerization"],
    "Kubernetes": ["kubernetes", "k8s"],
    "Git": ["git", "github", "gitlab"],
    "REST APIs": ["rest api", "rest apis", "restful", "api design"],
    "Cloud (AWS/GCP/Azure)": ["aws", "gcp", "google cloud", "azure", "cloud computing"],
    "Java": ["java", "spring boot"],
    "C++": ["c++", "cpp"],
    "Go": ["golang", "go language"],
    "UI/UX Design": ["figma", "ui/ux", "ux design", "ui design", "tailwind"],
    "Communication": ["communication", "presentation", "technical writing", "public speaking"],
    "Problem Solving": ["algorithms", "data structures", "dsa", "problem solving", "competitive programming"],
    "Research": ["research", "literature review", "publications", "experimentation"],
}


def normalize_skill(skill: str) -> str:
    """Normalize a skill string to its canonical catalog name when recognized."""
    cleaned = skill.strip()
    lower = cleaned.lower()
    for canonical, aliases in SKILL_CATALOG.items():
        if lower == canonical.lower() or lower in aliases:
            return canonical
    return cleaned


def extract_skills_from_text(text: str) -> List[str]:
    """Identify canonical technical and soft skills present in raw text."""
    lower = text.lower()
    found: List[str] = []
    for canonical, aliases in SKILL_CATALOG.items():
        for alias in aliases:
            # Word-boundary aware match to avoid false positives like 'go' inside 'good'
            pattern = r"(?<![a-z0-9])" + re.escape(alias) + r"(?![a-z0-9])"
            if re.search(pattern, lower):
                if canonical not in found:
                    found.append(canonical)
                break
    return found


def extract_text_from_pdf(file_bytes: bytes) -> Tuple[str, int, int]:
    """Extract clean text, page count, and word count from PDF bytes."""
    reader = PdfReader(io.BytesIO(file_bytes))
    pages_text: List[str] = []
    for idx, page in enumerate(reader.pages, start=1):
        raw = page.extract_text() or ""
        cleaned = re.sub(r"[ \t]+", " ", raw)
        cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
        if cleaned:
            pages_text.append(f"--- Page {idx} ---\n{cleaned}")
    full_text = "\n\n".join(pages_text).strip()
    word_count = len(re.findall(r"\b\w+\b", full_text))
    return full_text, len(reader.pages), word_count


def parse_opportunity_metadata(text: str) -> Dict:
    """Extract structured opportunity metadata (GPA, years, deadline, category, skills) from raw text."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip() and not ln.startswith("--- Page")]
    lower = text.lower()

    # Title heuristic: first meaningful non-header line
    title = "Uploaded Opportunity"
    for ln in lines[:6]:
        if 4 <= len(ln) <= 120 and not ln.lower().startswith(("page ", "http", "email", "date:")):
            title = re.sub(r"^(title|program|opportunity)\s*[:\-]\s*", "", ln, flags=re.I).strip()
            break

    # Organization heuristic
    organization = "Partner Organization"
    org_match = re.search(r"(?:organization|company|hosted by|offered by|university|sponsor)\s*[:\-]\s*([^\n]{2,80})", text, re.I)
    if org_match:
        organization = org_match.group(1).strip()
    elif len(lines) >= 2 and len(lines[1]) <= 80:
        organization = lines[1]

    # Category detection
    category = "Internship"
    if any(k in lower for k in ["hackathon", "buildathon", "ideathon", "24-hour", "48-hour"]):
        category = "Hackathon"
    elif any(k in lower for k in ["scholarship", "tuition", "bursary", "financial aid"]):
        category = "Scholarship"
    elif any(k in lower for k in ["fellowship", "fellow "]):
        category = "Fellowship"
    elif any(k in lower for k in ["research", "lab", "thesis", "mitacs", "reus"]):
        category = "Research"

    # Work mode
    work_mode = "Remote"
    if "hybrid" in lower:
        work_mode = "Hybrid"
    elif any(k in lower for k in ["on-site", "onsite", "in-person", "in person"]):
        work_mode = "On-site"

    # Deadline detection (YYYY-MM-DD or Month DD, YYYY)
    deadline = "2027-03-31"
    iso_match = re.search(r"\b(202[6-9]-\d{2}-\d{2})\b", text)
    if iso_match:
        deadline = iso_match.group(1)
    else:
        month_match = re.search(
            r"(?:deadline|apply by|due date|closes on|last date)\s*[:\-]?\s*([A-Za-z]{3,9}\s+\d{1,2},?\s+202[6-9])",
            text,
            re.I,
        )
        if month_match:
            deadline = month_match.group(1)

    # GPA detection (normalize to 4.0 scale if 10-point detected)
    min_gpa_4 = None
    gpa_match = re.search(r"(?:gpa|cgpa|grade)\s*(?:of|at least|>=|:)?\s*(\d+(?:\.\d+)?)\s*(?:/\s*(4\.0|4|10\.0|10))?", text, re.I)
    if gpa_match:
        val = float(gpa_match.group(1))
        scale_str = gpa_match.group(2)
        if scale_str and float(scale_str) > 4.5:
            min_gpa_4 = round((val / float(scale_str)) * 4.0, 2)
        elif val > 4.2 and val <= 10.0:
            min_gpa_4 = round((val / 10.0) * 4.0, 2)
        elif val <= 4.0:
            min_gpa_4 = round(val, 2)

    # Graduation years detection
    years = sorted({int(y) for y in re.findall(r"\b(202[5-9]|2030)\b", text)})
    # Filter out deadline year if it was the only match in a date string
    if not years:
        years = [2026, 2027, 2028]

    # Eligible degrees
    degrees = []
    if any(k in lower for k in ["bachelor", "b.tech", "b.e", "b.s", "undergraduate", "ug"]):
        degrees.append("Bachelor's")
    if any(k in lower for k in ["master", "m.tech", "m.s", "graduate", "pg"]):
        degrees.append("Master's")
    if "phd" in lower or "doctoral" in lower:
        degrees.append("PhD")
    if not degrees:
        degrees = ["Bachelor's", "Master's"]

    # Stipend / award
    stipend = "Competitive Stipend / Award"
    stipend_match = re.search(r"(?:stipend|award|prize|funding|grant|salary)\s*[:\-]?\s*([^\n]{3,70})", text, re.I)
    if stipend_match:
        stipend = stipend_match.group(1).strip()

    # Skills
    skills = extract_skills_from_text(text)
    required_skills = skills[:6] if skills else ["Python", "Problem Solving"]
    preferred_skills = skills[6:10]

    # Eligibility snippet
    elig_lines = [
        ln for ln in lines
        if any(w in ln.lower() for w in ["eligib", "gpa", "cgpa", "graduat", "student", "degree", "major", "must have", "requirement"])
    ]
    eligibility_text = " ".join(elig_lines[:5]) if elig_lines else text[:400]

    return {
        "title": title,
        "organization": organization,
        "category": category,
        "work_mode": work_mode,
        "location": "Global / Remote" if work_mode == "Remote" else "Specified in Document",
        "deadline": deadline,
        "stipend_or_award": stipend,
        "min_gpa_4": min_gpa_4,
        "eligible_years": years,
        "eligible_degrees": degrees,
        "required_skills": required_skills,
        "preferred_skills": preferred_skills,
        "eligibility_text": eligibility_text,
    }


def parse_resume_metadata(text: str) -> Dict:
    """Extract candidate skills, email, GPA, graduation year, and links from a student resume PDF."""
    skills = extract_skills_from_text(text)
    email_match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text)
    github_match = re.search(r"https?://(?:www\.)?github\.com/[A-Za-z0-9_-]+", text, re.I)
    linkedin_match = re.search(r"https?://(?:www\.)?linkedin\.com/in/[A-Za-z0-9_-]+", text, re.I)
    gpa_match = re.search(r"(?:gpa|cgpa)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(?:/\s*(4\.0|4|10\.0|10))?", text, re.I)
    year_match = re.search(r"\b(202[5-9]|2030)\b", text)

    suggestions: Dict = {
        "detected_skills": skills,
    }
    if email_match:
        suggestions["email"] = email_match.group(0)
    if github_match:
        suggestions["github_url"] = github_match.group(0)
    if linkedin_match:
        suggestions["linkedin_url"] = linkedin_match.group(0)
    if gpa_match:
        suggestions["gpa"] = float(gpa_match.group(1))
        if gpa_match.group(2):
            suggestions["gpa_scale"] = float(gpa_match.group(2))
    if year_match:
        suggestions["graduation_year"] = int(year_match.group(1))
    return suggestions


def generate_sample_opportunity_pdf() -> bytes:
    """Generate a realistic sample Opportunity Brochure PDF for instant demo & testing."""
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    width, height = letter

    lines = [
        ("Global AI & Cloud Student Innovation Fellowship 2027", 16, True),
        ("Organization: OpenScale AI Research Foundation", 12, True),
        ("", 10, False),
        ("Program Overview:", 12, True),
        ("The Global AI & Cloud Student Innovation Fellowship empowers university students", 10, False),
        ("to build applied Agentic AI, full-stack, and cloud-native software products.", 10, False),
        ("Fellows receive mentorship from senior engineers, cloud credits, and a stipend.", 10, False),
        ("", 10, False),
        ("Key Details:", 12, True),
        ("- Category: Fellowship", 10, False),
        ("- Work Mode: Remote (Global Cohort)", 10, False),
        ("- Application Deadline: 2027-02-28", 10, False),
        ("- Stipend / Award: $4,500 Stipend + $1,000 Cloud Credits", 10, False),
        ("", 10, False),
        ("Eligibility Criteria:", 12, True),
        ("- Enrolled in a Bachelor's or Master's degree in Computer Science or related STEM field.", 10, False),
        ("- Expected graduation year: 2026, 2027, or 2028.", 10, False),
        ("- Minimum GPA: 3.0 / 4.0 (or 7.5 / 10.0 CGPA).", 10, False),
        ("- Strong passion for building production AI applications and open-source software.", 10, False),
        ("", 10, False),
        ("Required Technical Skills:", 12, True),
        ("- Python, FastAPI, React, TypeScript, REST APIs, SQL, Git", 10, False),
        ("", 10, False),
        ("Preferred / Bonus Skills:", 12, True),
        ("- Generative AI (LLMs, RAG), Docker, Cloud (AWS/GCP/Azure), Machine Learning", 10, False),
        ("", 10, False),
        ("Application Deliverables:", 12, True),
        ("- Updated Resume/CV (PDF) and GitHub portfolio link.", 10, False),
        ("- 500-word Statement of Purpose describing an AI system you want to build.", 10, False),
        ("- Official or unofficial academic transcript.", 10, False),
    ]

    y = height - 60
    for text, size, bold in lines:
        if y < 60:
            c.showPage()
            y = height - 60
        c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        c.drawString(54, y, text)
        y -= size + 7

    c.save()
    return buf.getvalue()
