# SmartInfo – College Document & Guidance System

> **A simplified, lightweight academic circular analysis portal built for Diploma Computer Engineering minor-project.**

---

## 📂 Project Structure

```text
smartinfo/
│
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   └── mockData.js
│
├── backend/
│   ├── app.py
│   └── database.py
│
└── smartinfo.db
```

---

## 🚀 How to Run the Project

### Method 1: Frontend Only (Directly in Browser)
Double-click [`index.html`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/index.html) to open the portal in Chrome, Edge, or any modern web browser.

### Method 2: Python Local Static Server
```bash
python -m http.server 3000
```
Then visit: `http://localhost:3000`

### Method 3: Flask Backend (Full Stack with SQLite)
```bash
python backend/app.py
```
Then visit: `http://127.0.0.1:5000`

---

## 📄 File Descriptions

| File / Folder | Purpose |
| :--- | :--- |
| [`index.html`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/index.html) | Main HTML5 student portal page with navigation, circular cards, and profile modal. |
| [`admin.html`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/admin.html) | Secure Administrator Portal for uploading circulars, auto-extracting fields, and managing documents. |
| [`login.html`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/login.html) | Student login page with direct link to Administrator Portal. |
| [`register.html`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/register.html) | Student registration page. |
| [`css/style.css`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/css/style.css) | Custom styling for SmartInfo theme, category badges, dropzones, and diff comparison boxes. |
| [`js/app.js`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/js/app.js) | Student portal frontend logic, circular filtering, relevance matching, and admin upload gateway. |
| [`js/admin.js`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/js/admin.js) | Administrator logic for login, token verification, PDF upload, document deletion, and stats. |
| [`js/mockData.js`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/js/mockData.js) | Sample circulars and fallback mock data for testing. |
| [`backend/app.py`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/backend/app.py) | Python Flask REST API with protected `/upload`, `/admin/login`, `/documents/<id>` routes. |
| [`backend/db.py`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/backend/db.py) | SQLite database setup (students, admins, admin_tokens, documents tables). |

---

## 🔐 Administrator Access

Only authorized administrators can upload circulars or PDFs:

- **Admin URL**: `http://localhost:8080/admin.html` (or `admin.html`)
- **Default Admin ID**: `admin`
- **Default Password**: `Admin@123`
- **Capabilities**:
  - Secure login with hashed password and session token authentication.
  - Upload college PDFs with automatic text extraction (deadline, branch, semester, action).
  - Customize or override circular metadata (title, category, eligible audience, deadline).
  - Search, view, download, and delete published circulars.
  - Change administrator password.
