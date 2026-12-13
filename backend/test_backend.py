import io
import os
import sys

# Add backend directory to sys.path
sys.path.insert(0, os.path.dirname(__file__))

from app import app
from db import create_database, get_db

# Helper to generate a minimal valid PDF in memory
def create_sample_pdf(text):
    """Generate a valid single-page PDF with custom text in memory."""
    stream_data = b"BT\n/F1 12 Tf\n50 700 Td\n(" + text.encode("latin1") + b") Tj\nET\n"
    objs = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        b"4 0 obj\n<< /Length " + str(len(stream_data)).encode() + b" >>\nstream\n" + stream_data + b"endstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
    ]
    out = b"%PDF-1.4\n"
    offsets = []
    for obj in objs:
        offsets.append(len(out))
        out += obj
    xref_pos = len(out)
    out += b"xref\n0 6\n0000000000 65535 f \n"
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += b"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + str(xref_pos).encode() + b"\n%%EOF\n"
    return io.BytesIO(out)


def run_tests():
    print("========================================")
    print(" RUNNING SMARTINFO BACKEND TESTS")
    print("========================================")
    
    create_database()
    client = app.test_client()

    # 1. Health check
    res = client.get("/")
    assert res.status_code == 200, f"Health check failed: {res.status_code}"
    print("[PASS] 1. Backend health check (GET /)")

    # 2. Registration
    import time
    timestamp = int(time.time())
    email = f"student_{timestamp}@college.edu"
    enrollment = f"EN_{timestamp}"
    reg_data = {
        "name": "Rahul Sharma",
        "enrollment_no": enrollment,
        "email": email,
        "password": "Password@123",
        "branch": "Computer Engineering",
        "semester": 5
    }
    res = client.post("/register", json=reg_data)
    assert res.status_code == 201, f"Registration failed: {res.json}"
    print("[PASS] 2. Student registration (POST /register)")

    # 3. Duplicate Registration Prevention
    res = client.post("/register", json=reg_data)
    assert res.status_code == 400, "Duplicate registration was not rejected!"
    print("[PASS] 3. Duplicate registration rejected with 400")

    # 4. Login with correct password
    res = client.post("/login", json={"email": email, "password": "Password@123"})
    assert res.status_code == 200, f"Login failed: {res.json}"
    student = res.json["student"]
    student_id = student["id"]
    assert "password" not in student, "Password must not be returned in login!"
    assert student["name"] == "Rahul Sharma"
    print(f"[PASS] 4. Student login successful (POST /login) -> Student ID {student_id}")

    # 5. Login with wrong password
    res = client.post("/login", json={"email": email, "password": "WrongPassword"})
    assert res.status_code == 401, "Wrong password was not rejected with 401!"
    print("[PASS] 5. Incorrect password rejected with 401")

    # 6. Profile update
    res = client.put(f"/profile/{student_id}", json={
        "name": "Rahul K. Sharma",
        "branch": "Computer Engineering",
        "semester": 6
    })
    assert res.status_code == 200
    assert res.json["student"]["name"] == "Rahul K. Sharma"
    assert res.json["student"]["semester"] == 6
    # Switch back to semester 5 for relevance testing
    client.put(f"/profile/{student_id}", json={
        "name": "Rahul Sharma",
        "branch": "Computer Engineering",
        "semester": 5
    })
    print("[PASS] 6. Profile update (PUT /profile/<id>)")

    # 7. Admin Login & Upload Protection
    # 7a. Unauthorized upload attempt (should be rejected with 401)
    txt_file = io.BytesIO(b"Just plain text")
    res = client.post("/upload", data={"file": (txt_file, "notice.txt")}, content_type="multipart/form-data")
    assert res.status_code == 401, "Upload without admin authentication must be rejected with 401!"
    print("[PASS] 7a. Unauthorized upload rejected with 401 (Admin authentication required)")

    # 7b. Admin Login with correct Admin ID & password
    res_admin = client.post("/admin/login", json={"admin_id": "admin", "password": "Admin@123"})
    assert res_admin.status_code == 200, f"Admin login failed: {res_admin.json}"
    admin_token = res_admin.json["token"]
    assert "token" in res_admin.json
    assert res_admin.json["admin"]["admin_id"] == "admin"
    print("[PASS] 7b. Admin login successful (POST /admin/login)")

    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 7c. Non-PDF upload rejection with Admin token
    txt_file2 = io.BytesIO(b"Just plain text")
    res = client.post("/upload", data={"file": (txt_file2, "notice.txt")}, headers=admin_headers, content_type="multipart/form-data")
    assert res.status_code == 400, "Non-PDF file should be rejected with 400"
    print("[PASS] 7c. Non-PDF upload rejected with 400")

    # 8. Valid PDF upload & field extraction (Document 1) by Admin
    pdf1 = create_sample_pdf("MYSY Scholarship 2026. Submit documents by 15 October 2026 for Computer Engineering Semester 5 students.")
    res = client.post("/upload", data={
        "file": (pdf1, "MYSY_Scholarship_2026.pdf"),
        "category": "Scholarship"
    }, headers=admin_headers, content_type="multipart/form-data")
    assert res.status_code == 201, f"Upload failed: {res.json}"
    doc1 = res.json
    doc1_id = doc1["id"]
    assert doc1["title"] == "MYSY Scholarship 2026"
    assert doc1["deadline"] == "15 October 2026"
    assert doc1["eligible_branch"] == "Computer Engineering"
    assert doc1["eligible_semester"] == "Semester 5"
    assert doc1["action"] == "Submit"
    assert doc1["uploaded_by_admin"] == "admin"
    print(f"[PASS] 8. Admin PDF uploaded & fields extracted (Doc ID: {doc1_id}):")
    print(f"       Title: {doc1['title']} | Deadline: {doc1['deadline']} | Branch: {doc1['eligible_branch']} | Sem: {doc1['eligible_semester']} | Action: {doc1['action']}")

    # 9. Verify PDF saved in uploads folder
    saved_path = os.path.join(os.path.dirname(__file__), "uploads", "MYSY_Scholarship_2026.pdf")
    assert os.path.exists(saved_path), "Uploaded PDF file was not saved on disk!"
    print("[PASS] 9. PDF file verified saved on disk in uploads/")

    # 10. Relevance checking via GET /documents/<id>?student_id=<student_id>
    res = client.get(f"/documents/{doc1_id}?student_id={student_id}")
    assert res.status_code == 200
    rel = res.json.get("relevance_result")
    assert rel is not None
    assert rel["relevance"] == "Likely Relevant"
    print(f"[PASS] 10. Relevance check for matching student: {rel['relevance']} (Reasons: {rel['reasons']})")

    # 10b. Relevance check for mismatching student (Civil Engineering)
    # Register a Civil Engineering student
    civil_email = f"civil_{timestamp}@college.edu"
    client.post("/register", json={
        "name": "Amit Patel",
        "enrollment_no": f"EN_CIVIL_{timestamp}",
        "email": civil_email,
        "password": "Password@123",
        "branch": "Civil Engineering",
        "semester": 3
    })
    res_login = client.post("/login", json={"email": civil_email, "password": "Password@123"})
    civil_id = res_login.json["student"]["id"]
    res = client.get(f"/documents/{doc1_id}?student_id={civil_id}")
    rel_mismatch = res.json.get("relevance_result")
    assert rel_mismatch["relevance"] == "May Not Be Relevant"
    print(f"[PASS] 10b. Relevance check for mismatching student: {rel_mismatch['relevance']}")

    # 11. Document list
    res = client.get("/documents")
    assert res.status_code == 200
    assert len(res.json) >= 1
    print(f"[PASS] 11. Document list (GET /documents) returned {len(res.json)} document(s)")

    # 11b. Test PDF with no extractable text
    empty_pdf = io.BytesIO(b"%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\nxref\n0 3\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \ntrailer << /Size 3 /Root 1 0 R >>\nstartxref\n115\n%%EOF\n")
    res = client.post("/upload", data={"file": (empty_pdf, "scanned_image.pdf")}, headers=admin_headers, content_type="multipart/form-data")
    assert res.status_code == 201
    assert "PDF uploaded, but text could not be extracted" in res.json["message"]
    print("[PASS] 11b. PDF with no text handled: 'PDF uploaded, but text could not be extracted'")

    # 12. Upload revised PDF (Document 2) for change detection
    pdf2 = create_sample_pdf("MYSY Scholarship Revised 2026. Apply online by 25 October 2026 for Computer Engineering Semester 5 students.")
    res = client.post("/upload", data={
        "file": (pdf2, "MYSY_Scholarship_Revised_2026.pdf"),
        "category": "Scholarship"
    }, headers=admin_headers, content_type="multipart/form-data")
    assert res.status_code == 201
    doc2_id = res.json["id"]
    print(f"[PASS] 12. Revised PDF uploaded by admin (Doc ID: {doc2_id})")

    # 13. Change detection (POST /compare)
    res = client.post("/compare", json={"doc_id_1": doc1_id, "doc_id_2": doc2_id})
    assert res.status_code == 200
    compare_res = res.json
    assert len(compare_res["changes"]) >= 2
    print("[PASS] 13. Change detection (POST /compare) successful:")
    for change in compare_res["changes"]:
        print(f"       Field '{change['field']}': Old='{change['old']}' -> New='{change['new']}'")

    # 14. Admin Stats check
    res_stats = client.get("/admin/stats", headers=admin_headers)
    assert res_stats.status_code == 200
    assert "total_documents" in res_stats.json
    print(f"[PASS] 14. Admin stats verified (Total docs: {res_stats.json['total_documents']})")

    print("========================================")
    print(" ALL TESTS PASSED SUCCESSFULLY! (14/14)")
    print("========================================")


if __name__ == "__main__":
    run_tests()
