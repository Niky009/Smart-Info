import os
import re
import sqlite3
from datetime import datetime
from flask import Flask, jsonify, request
from flask_cors import CORS
from pypdf import PdfReader
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename
from db import create_database, get_db

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER

create_database()


# --- HELPER FUNCTIONS FOR PDF & FIELD EXTRACTION ---

def extract_pdf_text(file_path):
    """Read text from all pages of an uploaded PDF file."""
    text = ""
    try:
        reader = PdfReader(file_path)
        for page in reader.pages:
            content = page.extract_text()
            if content:
                text += content + "\n"
    except Exception:
        pass
    return text.strip()


def extract_deadline(text):
    """Extract deadline date: DD/MM/YYYY, DD-MM-YYYY, or DD Month YYYY."""
    # Pattern 1: DD/MM/YYYY or DD-MM-YYYY (e.g. 15/10/2026 or 15-10-2026)
    match = re.search(r"\b\d{1,2}[/-]\d{1,2}[/-]\d{4}\b", text)
    if match:
        return match.group(0)

    # Pattern 2: DD Month YYYY (e.g. 15 October 2026 or 15 Oct 2026)
    month_regex = r"\b\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b"
    match_words = re.search(month_regex, text, re.IGNORECASE)
    if match_words:
        return match_words.group(0)

    return "Not Specified"


def extract_branch(text):
    """Extract college branch using basic branch name keywords."""
    branch_regex = r"\b(Computer Engineering|Information Technology|Mechanical Engineering|Civil Engineering|Electrical Engineering)\b"
    match = re.search(branch_regex, text, re.IGNORECASE)
    return match.group(0).title() if match else "All Branches"


def extract_semester(text):
    """Extract semester: matches 'Semester 5', 'Sem 5', etc."""
    match = re.search(r"\b(?:Semester|Sem)[ -]?(\d{1,2})\b", text, re.IGNORECASE)
    return f"Semester {match.group(1)}" if match else "All Semesters"


def extract_action(text):
    """Extract action verb: submit, apply, register, report, verify, pay, upload."""
    action_regex = r"\b(submit|apply|register|report|verify|pay|upload)\b"
    match = re.search(action_regex, text, re.IGNORECASE)
    return match.group(1).capitalize() if match else "General Notification"


def check_relevance(student, doc):
    """
    Check if a document matches the student's branch and semester.
    Rules:
    - Both match -> Likely Relevant
    - One mismatches -> May Not Be Relevant
    - Document data missing -> More Information Required
    """
    doc_branch = (doc.get("eligible_branch") or "").strip().lower()
    doc_sem = (doc.get("eligible_semester") or "").strip().lower()
    stu_branch = (student.get("branch") or "").strip().lower()
    stu_sem = str(student.get("semester") or "").strip()

    reasons = []
    has_mismatch = False
    has_missing = False

    # Check Branch
    if not doc_branch or doc_branch in ["not specified", ""]:
        has_missing = True
        reasons.append("Eligible branch is not specified in the document")
    elif doc_branch == "all branches" or doc_branch in stu_branch or stu_branch in doc_branch:
        reasons.append(f"Branch matches ({student.get('branch')})")
    else:
        has_mismatch = True
        reasons.append(f"Branch does not match (Document: {doc.get('eligible_branch')}, Student: {student.get('branch')})")

    # Check Semester
    if not doc_sem or doc_sem in ["not specified", ""]:
        has_missing = True
        reasons.append("Eligible semester is not specified in the document")
    elif doc_sem == "all semesters" or stu_sem in doc_sem:
        reasons.append(f"Semester matches (Semester {stu_sem})")
    else:
        has_mismatch = True
        reasons.append(f"Semester does not match (Document: {doc.get('eligible_semester')}, Student: Semester {stu_sem})")

    if has_mismatch:
        status = "May Not Be Relevant"
    elif has_missing:
        status = "More Information Required"
    else:
        status = "Likely Relevant"

    return {"relevance": status, "reasons": reasons}


# --- API ROUTES ---

@app.route("/")
def home():
    return jsonify({"message": "SmartInfo backend is running successfully"})


# 1. Student Registration
@app.route("/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    enrollment_no = (data.get("enrollment_no") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    branch = (data.get("branch") or "").strip()
    semester = data.get("semester")

    if not all([name, enrollment_no, email, password, branch, semester]):
        return jsonify({"message": "Please fill all fields"}), 400

    try:
        semester = int(semester)
    except (ValueError, TypeError):
        pass

    hashed_password = generate_password_hash(password)
    conn = get_db()
    try:
        conn.execute("""
            INSERT INTO students (name, enrollment_no, email, password, branch, semester)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (name, enrollment_no, email, hashed_password, branch, semester))
        conn.commit()
        return jsonify({"message": "Student registered successfully"}), 201
    except sqlite3.IntegrityError:
        return jsonify({"message": "Email or enrollment number already exists"}), 400
    finally:
        conn.close()


# 2. Student Login
@app.route("/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"message": "Please enter email and password"}), 400

    conn = get_db()
    student = conn.execute("SELECT * FROM students WHERE lower(email) = ?", (email,)).fetchone()
    conn.close()

    if student is None or not check_password_hash(student["password"], password):
        return jsonify({"message": "Invalid email or password"}), 401

    return jsonify({
        "message": "Login successful",
        "student": {
            "id": student["id"],
            "name": student["name"],
            "enrollment_no": student["enrollment_no"],
            "email": student["email"],
            "branch": student["branch"],
            "semester": student["semester"]
        }
    }), 200


# 3. Profile Update
@app.route("/profile/<int:student_id>", methods=["PUT"])
def update_profile(student_id):
    data = request.get_json() or {}
    name = data.get("name")
    branch = data.get("branch")
    semester = data.get("semester")

    if not all([name, branch, semester]):
        return jsonify({"message": "Name, branch, and semester are required"}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE students
        SET name = ?, branch = ?, semester = ?
        WHERE id = ?
    """, (name, branch, semester, student_id))
    conn.commit()

    if cursor.rowcount == 0:
        conn.close()
        return jsonify({"message": "Student not found"}), 404

    updated = conn.execute("SELECT * FROM students WHERE id = ?", (student_id,)).fetchone()
    conn.close()

    return jsonify({
        "message": "Profile updated successfully",
        "student": {
            "id": updated["id"],
            "name": updated["name"],
            "enrollment_no": updated["enrollment_no"],
            "email": updated["email"],
            "branch": updated["branch"],
            "semester": updated["semester"]
        }
    }), 200


# 4. PDF Upload & Automatic Field Extraction
@app.route("/upload", methods=["POST"])
def upload_document():
    file = request.files.get("file")
    if not file:
        return jsonify({"message": "Please select a PDF file"}), 400

    if not file.filename.lower().endswith(".pdf"):
        return jsonify({"message": "Only PDF files are allowed"}), 400

    file_name = secure_filename(file.filename)
    title = os.path.splitext(file_name)[0].replace("_", " ").replace("-", " ")
    category = request.form.get("category", "General")
    raw_uploaded_by = request.form.get("uploaded_by")
    if raw_uploaded_by in ("", "null", "undefined", None):
        uploaded_by = None
    else:
        try:
            uploaded_by = int(raw_uploaded_by)
        except (ValueError, TypeError):
            uploaded_by = None

    file_path = os.path.join(app.config["UPLOAD_FOLDER"], file_name)
    file.save(file_path)

    full_text = extract_pdf_text(file_path)
    deadline = extract_deadline(full_text)
    branch = extract_branch(full_text)
    semester = extract_semester(full_text)
    action = extract_action(full_text)
    upload_date = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO documents (
            title, category, file_name, uploaded_by, upload_date,
            full_text, deadline, eligible_branch, eligible_semester, action
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        title, category, file_name, uploaded_by, upload_date,
        full_text, deadline, branch, semester, action
    ))
    doc_id = cursor.lastrowid
    conn.commit()
    conn.close()

    response_data = {
        "id": doc_id,
        "title": title,
        "category": category,
        "file_name": file_name,
        "deadline": deadline,
        "eligible_branch": branch,
        "eligible_semester": semester,
        "action": action
    }

    if not full_text:
        response_data["message"] = "PDF uploaded, but text could not be extracted"
        return jsonify(response_data), 201

    response_data["message"] = "Document uploaded and processed successfully"
    return jsonify(response_data), 201


# 5. Document List
@app.route("/documents", methods=["GET"])
def get_documents():
    conn = get_db()
    rows = conn.execute("""
        SELECT id, title, category, file_name, uploaded_by,
               upload_date, deadline, eligible_branch, eligible_semester, action
        FROM documents
        ORDER BY id DESC
    """).fetchall()
    conn.close()
    return jsonify([dict(row) for row in rows]), 200


# 6. Document Details with Optional Relevance Checking
@app.route("/documents/<int:document_id>", methods=["GET"])
def get_document(document_id):
    conn = get_db()
    doc_row = conn.execute("SELECT * FROM documents WHERE id = ?", (document_id,)).fetchone()
    if doc_row is None:
        conn.close()
        return jsonify({"message": "Document not found"}), 404

    doc_data = dict(doc_row)
    student_id = request.args.get("student_id")
    if student_id:
        stu_row = conn.execute("SELECT * FROM students WHERE id = ?", (student_id,)).fetchone()
        if stu_row:
            doc_data["relevance_result"] = check_relevance(dict(stu_row), doc_data)

    conn.close()
    return jsonify(doc_data), 200


# 7. Document Field Change Detection
@app.route("/compare", methods=["POST"])
def compare_documents():
    data = request.get_json() or {}
    doc_id_1 = data.get("doc_id_1")
    doc_id_2 = data.get("doc_id_2")

    if not doc_id_1 or not doc_id_2:
        return jsonify({"message": "Please provide doc_id_1 and doc_id_2"}), 400

    conn = get_db()
    doc1 = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id_1,)).fetchone()
    doc2 = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id_2,)).fetchone()
    conn.close()

    if not doc1 or not doc2:
        return jsonify({"message": "One or both documents could not be found"}), 404

    fields_to_compare = [
        ("deadline", "Deadline"),
        ("eligible_branch", "Branch"),
        ("eligible_semester", "Semester"),
        ("action", "Action")
    ]

    changes = []
    for db_col, label in fields_to_compare:
        val1 = doc1[db_col] or "Not Specified"
        val2 = doc2[db_col] or "Not Specified"
        if val1 != val2:
            changes.append({"field": label, "old": val1, "new": val2})

    return jsonify({
        "document_1": {"id": doc1["id"], "title": doc1["title"]},
        "document_2": {"id": doc2["id"], "title": doc2["title"]},
        "changes": changes,
        "total_changes": len(changes)
    }), 200


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)