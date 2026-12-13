import os
import re
import secrets
import sqlite3
from datetime import datetime
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from pypdf import PdfReader
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename
from db import create_database, get_db

FRONTEND_FOLDER = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

app = Flask(__name__, static_folder=FRONTEND_FOLDER, static_url_path="")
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


# --- ADMIN AUTHENTICATION HELPERS ---

def verify_admin_request(req):
    """
    Check if the incoming request is authenticated as an admin.
    Accepts:
    - Header: Authorization: Bearer <token>
    - Header: X-Admin-Token: <token>
    - Form / Query param: admin_token
    - Form / JSON body: admin_id and admin_password (direct fallback)
    Returns admin row dictionary if valid, else None.
    """
    token = None
    auth_header = req.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header.split(" ", 1)[1].strip()
    if not token:
        token = req.headers.get("X-Admin-Token")
    if not token:
        token = req.form.get("admin_token") or req.args.get("admin_token")
    if not token and req.is_json:
        token = (req.get_json(silent=True) or {}).get("admin_token")

    conn = get_db()
    if token:
        token_row = conn.execute("SELECT * FROM admin_tokens WHERE token = ?", (token,)).fetchone()
        if token_row:
            admin_row = conn.execute("SELECT * FROM admins WHERE admin_id = ?", (token_row["admin_id"],)).fetchone()
            conn.close()
            if admin_row:
                return dict(admin_row)

    # Fallback: direct credentials in form or json
    admin_id = req.form.get("admin_id") or req.args.get("admin_id")
    admin_password = req.form.get("admin_password") or req.args.get("admin_password")
    if not admin_id and req.is_json:
        body = req.get_json(silent=True) or {}
        admin_id = body.get("admin_id")
        admin_password = body.get("admin_password") or body.get("password")

    if admin_id and admin_password:
        admin_row = conn.execute("SELECT * FROM admins WHERE lower(admin_id) = ?", (admin_id.strip().lower(),)).fetchone()
        conn.close()
        if admin_row and check_password_hash(admin_row["password"], admin_password):
            return dict(admin_row)
        return None

    conn.close()
    return None


# --- API ROUTES ---

@app.route("/")
def home():
    return send_from_directory(FRONTEND_FOLDER, "login.html")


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


# 2b. Reset Password – Step 1: Verify Email Exists
@app.route("/reset-password/verify-email", methods=["POST"])
def reset_verify_email():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()

    if not email:
        return jsonify({"message": "Please provide your email address"}), 400

    conn = get_db()
    student = conn.execute(
        "SELECT id FROM students WHERE lower(email) = ?", (email,)
    ).fetchone()
    conn.close()

    if not student:
        return jsonify({"message": "No student account found with this email address"}), 404

    return jsonify({"message": "Email verified", "exists": True}), 200


# 2c. Reset Password – Step 2: Verify Enrollment Number
@app.route("/reset-password/verify-enrollment", methods=["POST"])
def reset_verify_enrollment():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    enrollment_no = (data.get("enrollment_no") or "").strip()

    if not email or not enrollment_no:
        return jsonify({"message": "Email and enrollment number are required"}), 400

    conn = get_db()
    student = conn.execute(
        "SELECT id FROM students WHERE lower(email) = ? AND enrollment_no = ?",
        (email, enrollment_no)
    ).fetchone()
    conn.close()

    if not student:
        return jsonify({"message": "Enrollment number does not match the provided email"}), 401

    return jsonify({"message": "Identity verified successfully", "verified": True}), 200


# 2d. Reset Password – Step 3: Set New Password
@app.route("/reset-password", methods=["POST"])
def reset_password():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    enrollment_no = (data.get("enrollment_no") or "").strip()
    new_password = data.get("new_password") or ""

    if not email or not enrollment_no or not new_password:
        return jsonify({"message": "Email, enrollment number, and new password are required"}), 400

    if len(new_password) < 6:
        return jsonify({"message": "Password must be at least 6 characters long"}), 400

    conn = get_db()
    student = conn.execute(
        "SELECT id FROM students WHERE lower(email) = ? AND enrollment_no = ?",
        (email, enrollment_no)
    ).fetchone()

    if not student:
        conn.close()
        return jsonify({"message": "Verification failed. Email and enrollment number do not match"}), 401

    hashed_password = generate_password_hash(new_password)
    conn.execute(
        "UPDATE students SET password = ? WHERE id = ?",
        (hashed_password, student["id"])
    )
    conn.commit()
    conn.close()

    return jsonify({"message": "Password has been reset successfully"}), 200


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


# 4. Admin-Only PDF & Circular Upload
@app.route("/upload", methods=["POST"])
def upload_document():
    admin = verify_admin_request(request)
    if not admin:
        return jsonify({
            "message": "Access denied: Only administrators can upload documents. Please log in with admin ID and password."
        }), 401

    file = request.files.get("file")
    if not file:
        return jsonify({"message": "Please select a PDF file"}), 400

    if not file.filename.lower().endswith(".pdf"):
        return jsonify({"message": "Only PDF files are allowed"}), 400

    file_name = secure_filename(file.filename)
    file_path = os.path.join(app.config["UPLOAD_FOLDER"], file_name)
    file.save(file_path)

    full_text = extract_pdf_text(file_path)
    extracted_deadline = extract_deadline(full_text)
    extracted_branch = extract_branch(full_text)
    extracted_semester = extract_semester(full_text)
    extracted_action = extract_action(full_text)

    # Allow custom values from form if provided by admin, otherwise use extracted
    custom_title = (request.form.get("title") or "").strip()
    title = custom_title if custom_title else os.path.splitext(file_name)[0].replace("_", " ").replace("-", " ")
    category = request.form.get("category", "General") or "General"

    custom_deadline = (request.form.get("deadline") or "").strip()
    deadline = custom_deadline if custom_deadline else extracted_deadline

    custom_branch = (request.form.get("eligible_branch") or "").strip()
    branch = custom_branch if custom_branch else extracted_branch

    custom_semester = (request.form.get("eligible_semester") or "").strip()
    semester = custom_semester if custom_semester else extracted_semester

    custom_action = (request.form.get("action") or "").strip()
    action = custom_action if custom_action else extracted_action

    upload_date = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    uploaded_by_admin = admin["admin_id"]

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO documents (
            title, category, file_name, uploaded_by, upload_date,
            full_text, deadline, eligible_branch, eligible_semester, action, uploaded_by_admin
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        title, category, file_name, None, upload_date,
        full_text, deadline, branch, semester, action, uploaded_by_admin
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
        "action": action,
        "uploaded_by_admin": uploaded_by_admin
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
               upload_date, deadline, eligible_branch, eligible_semester, action, uploaded_by_admin
        FROM documents
        ORDER BY id DESC
    """).fetchall()
    conn.close()
    return jsonify([dict(row) for row in rows]), 200


# --- ADMIN MANAGEMENT ROUTES ---

@app.route("/admin/login", methods=["POST"])
def admin_login():
    data = request.get_json() or {}
    admin_id = (data.get("admin_id") or "").strip()
    password = data.get("password") or ""

    if not admin_id or not password:
        return jsonify({"message": "Please enter both Admin ID and Password"}), 400

    conn = get_db()
    admin = conn.execute("SELECT * FROM admins WHERE lower(admin_id) = ?", (admin_id.lower(),)).fetchone()

    if admin is None or not check_password_hash(admin["password"], password):
        conn.close()
        return jsonify({"message": "Invalid Admin ID or Password"}), 401

    token = secrets.token_hex(24)
    conn.execute("INSERT INTO admin_tokens (token, admin_id, created_at) VALUES (?, ?, ?)",
                 (token, admin["admin_id"], datetime.now().strftime("%Y-%m-%d %H:%M:%S")))
    conn.commit()
    conn.close()

    return jsonify({
        "message": "Admin login successful",
        "token": token,
        "admin": {
            "id": admin["id"],
            "admin_id": admin["admin_id"],
            "name": admin["name"]
        }
    }), 200


@app.route("/admin/logout", methods=["POST"])
def admin_logout():
    auth_header = request.headers.get("Authorization", "")
    token = None
    if auth_header.startswith("Bearer "):
        token = auth_header.split(" ", 1)[1].strip()
    if not token:
        token = request.headers.get("X-Admin-Token")
    if not token and request.is_json:
        token = (request.get_json(silent=True) or {}).get("admin_token")
    if not token:
        token = request.form.get("admin_token")

    if token:
        conn = get_db()
        conn.execute("DELETE FROM admin_tokens WHERE token = ?", (token,))
        conn.commit()
        conn.close()

    return jsonify({"message": "Admin logged out successfully"}), 200


@app.route("/admin/verify", methods=["GET"])
def admin_verify():
    admin = verify_admin_request(request)
    if not admin:
        return jsonify({"authenticated": False, "message": "Invalid or expired admin session"}), 401
    return jsonify({
        "authenticated": True,
        "admin": {
            "id": admin["id"],
            "admin_id": admin["admin_id"],
            "name": admin["name"]
        }
    }), 200


@app.route("/admin/stats", methods=["GET"])
def admin_stats():
    admin = verify_admin_request(request)
    if not admin:
        return jsonify({"message": "Admin authentication required"}), 401

    conn = get_db()
    doc_count = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    stu_count = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
    cat_rows = conn.execute("SELECT DISTINCT category FROM documents WHERE category IS NOT NULL").fetchall()
    categories = [r[0] for r in cat_rows if r[0]]
    conn.close()

    return jsonify({
        "total_documents": doc_count,
        "total_students": stu_count,
        "total_categories": len(categories),
        "categories": categories
    }), 200


@app.route("/admin/change-password", methods=["POST"])
def admin_change_password():
    admin = verify_admin_request(request)
    if not admin:
        return jsonify({"message": "Admin authentication required"}), 401

    data = request.get_json() or {}
    old_password = data.get("old_password") or ""
    new_password = data.get("new_password") or ""

    if not old_password or not new_password:
        return jsonify({"message": "Both current password and new password are required"}), 400

    if len(new_password) < 6:
        return jsonify({"message": "New password must be at least 6 characters long"}), 400

    if not check_password_hash(admin["password"], old_password):
        return jsonify({"message": "Current password is incorrect"}), 400

    new_hash = generate_password_hash(new_password)
    conn = get_db()
    conn.execute("UPDATE admins SET password = ? WHERE id = ?", (new_hash, admin["id"]))
    conn.commit()
    conn.close()

    return jsonify({"message": "Admin password updated successfully"}), 200


@app.route("/documents/<int:document_id>", methods=["DELETE"])
def delete_document(document_id):
    admin = verify_admin_request(request)
    if not admin:
        return jsonify({"message": "Admin authentication required to delete documents"}), 401

    conn = get_db()
    doc = conn.execute("SELECT * FROM documents WHERE id = ?", (document_id,)).fetchone()
    if not doc:
        conn.close()
        return jsonify({"message": "Document not found"}), 404

    file_name = doc["file_name"]
    conn.execute("DELETE FROM documents WHERE id = ?", (document_id,))
    conn.commit()
    conn.close()

    if file_name:
        file_path = os.path.join(app.config["UPLOAD_FOLDER"], file_name)
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except Exception:
                pass

    return jsonify({"message": "Document deleted successfully", "id": document_id}), 200


@app.route("/uploads/<path:filename>")
def serve_upload(filename):
    return send_from_directory(app.config["UPLOAD_FOLDER"], filename)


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
    port = int(os.environ.get("PORT", 5000))
    is_prod = "PORT" in os.environ
    app.run(host="0.0.0.0" if is_prod else "127.0.0.1", port=port, debug=not is_prod)