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
| [`index.html`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/index.html) | Main HTML5 page with Bootstrap 5.3 navigation, cards, and modal dialogs. |
| [`css/style.css`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/css/style.css) | Custom styling for SmartInfo theme, category badges, and diff comparison boxes. |
| [`js/app.js`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/js/app.js) | Vanilla JavaScript logic for tab navigation, card rendering, and upload simulation. |
| [`js/mockData.js`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/js/mockData.js) | Initial student profile and sample circulars (Scholarship, Internship, Exam). |
| [`backend/app.py`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/backend/app.py) | Python Flask REST API for PDF upload, regex extraction, and relevance matching. |
| [`backend/database.py`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/backend/database.py) | SQLite database helper for managing tables, queries, and seeding initial records. |
| [`smartinfo.db`](file:///c:/Users/Infinity/Downloads/smartinfo-%E2%80%93-college-document-&-guidance-system/smartinfo.db) | SQLite database file storing circulars and student profile data. |
