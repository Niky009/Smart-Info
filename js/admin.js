/**
 * SmartInfo – Administrator Logic (js/admin.js)
 * Handles Admin authentication, PDF circular upload with field extraction,
 * circular repository management, deletion, stats, and password updates.
 */

const API_BASE = window.location.protocol === "file:" ? "http://127.0.0.1:5000" : "";

let adminState = {
    token: localStorage.getItem("admin_token") || null,
    admin: JSON.parse(localStorage.getItem("admin_info") || "null"),
    documents: [],
    selectedFile: null,
    pendingDeleteId: null
};

// Initialize on page load
document.addEventListener("DOMContentLoaded", function () {
    setupDropzone();
    initAdminSession();
});


/* =========================================================
   1. SESSION INITIALIZATION & VERIFICATION
   ========================================================= */

async function initAdminSession() {
    if (!adminState.token) {
        showLoginView();
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/admin/verify`, {
            headers: {
                "Authorization": `Bearer ${adminState.token}`
            }
        });

        if (response.ok) {
            const data = await response.json();
            adminState.admin = data.admin;
            localStorage.setItem("admin_info", JSON.stringify(data.admin));
            showDashboardView();
            loadAdminStats();
            loadAdminDocuments();
        } else {
            // Session expired or invalid
            clearAdminAuth();
            showLoginView();
            showAdminToast("Session expired. Please log in again.", true);
        }
    } catch (err) {
        console.error("Could not verify session with backend:", err);
        // If server is not responding, still show login with friendly notice
        showLoginView();
        showAdminToast("Could not reach the SmartInfo backend server.", true);
    }
}

function showLoginView() {
    document.getElementById("adminLoginSection").classList.remove("d-none");
    document.getElementById("adminDashboardSection").classList.add("d-none");
    document.getElementById("adminUserArea").classList.add("d-none");
}

function showDashboardView() {
    document.getElementById("adminLoginSection").classList.add("d-none");
    document.getElementById("adminDashboardSection").classList.remove("d-none");
    document.getElementById("adminUserArea").classList.remove("d-none");

    if (adminState.admin) {
        document.getElementById("adminDisplayName").innerText = adminState.admin.name || "Administrator";
        document.getElementById("adminIdDisplay").innerText = adminState.admin.admin_id || "admin";
    }
}

function clearAdminAuth() {
    adminState.token = null;
    adminState.admin = null;
    localStorage.removeItem("admin_token");
    localStorage.removeItem("admin_info");
}


/* =========================================================
   2. ADMIN LOGIN & LOGOUT
   ========================================================= */

async function handleAdminLogin(event) {
    event.preventDefault();
    const alertBox = document.getElementById("loginAlert");
    const submitBtn = document.getElementById("loginSubmitBtn");
    alertBox.classList.add("d-none");

    const adminId = document.getElementById("loginAdminId").value.trim();
    const password = document.getElementById("loginAdminPassword").value;

    if (!adminId || !password) {
        alertBox.innerText = "Please provide both Admin ID and Password";
        alertBox.classList.remove("d-none");
        return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `
        <span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
        <span>Verifying...</span>
    `;

    try {
        const response = await fetch(`${API_BASE}/admin/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ admin_id: adminId, password: password })
        });

        const data = await response.json();
        submitBtn.disabled = false;
        submitBtn.innerHTML = `
            <span>Sign In as Admin</span>
            <span class="material-symbols-outlined fs-6">arrow_forward</span>
        `;

        if (response.ok) {
            adminState.token = data.token;
            adminState.admin = data.admin;
            localStorage.setItem("admin_token", data.token);
            localStorage.setItem("admin_info", JSON.stringify(data.admin));

            showAdminToast("Admin authenticated successfully!");
            showDashboardView();
            loadAdminStats();
            loadAdminDocuments();
        } else {
            alertBox.innerText = data.message || "Invalid Admin credentials.";
            alertBox.classList.remove("d-none");
        }
    } catch (err) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `
            <span>Sign In as Admin</span>
            <span class="material-symbols-outlined fs-6">arrow_forward</span>
        `;
        alertBox.innerText = "Cannot connect to SmartInfo backend server. Please try again.";
        alertBox.classList.remove("d-none");
    }
}

async function handleAdminLogout() {
    if (adminState.token) {
        try {
            await fetch(`${API_BASE}/admin/logout`, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${adminState.token}`
                }
            });
        } catch (e) {
            // Ignore error on logout
        }
    }
    clearAdminAuth();
    showLoginView();
    showAdminToast("You have been logged out.");
}

function fillDemoCredentials() {
    document.getElementById("loginAdminId").value = "admin";
    document.getElementById("loginAdminPassword").value = "Admin@123";
}

function togglePasswordVisibility(fieldId, btn) {
    const field = document.getElementById(fieldId);
    const icon = btn.querySelector(".material-symbols-outlined");
    if (field.type === "password") {
        field.type = "text";
        icon.innerText = "visibility_off";
    } else {
        field.type = "password";
        icon.innerText = "visibility";
    }
}


/* =========================================================
   3. DRAG & DROP AND FILE SELECTION
   ========================================================= */

function setupDropzone() {
    const dropzone = document.getElementById("adminDropzone");
    if (!dropzone) return;

    ["dragenter", "dragover"].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.style.borderColor = "var(--si-primary)";
            dropzone.style.backgroundColor = "#e0f2fe";
        });
    });

    ["dragleave", "drop"].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.style.borderColor = "#93c5fd";
            dropzone.style.backgroundColor = "#f0f7ff";
        });
    });

    dropzone.addEventListener("drop", (e) => {
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            processSelectedFile(files[0]);
        }
    });
}

function handleFileChange(event) {
    const file = event.target.files && event.target.files[0];
    if (file) {
        processSelectedFile(file);
    }
}

function processSelectedFile(file) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
        showAdminToast("Only PDF files are supported", true);
        return;
    }

    adminState.selectedFile = file;

    // Show preview card
    document.getElementById("filePreviewCard").classList.remove("d-none");
    document.getElementById("previewFileName").innerText = file.name;
    const sizeKB = (file.size / 1024).toFixed(1);
    document.getElementById("previewFileSize").innerText = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(2)} MB` : `${sizeKB} KB`;

    // Auto-fill title if empty
    const titleInput = document.getElementById("uploadTitle");
    if (!titleInput.value.trim()) {
        const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
        titleInput.value = cleanName;
    }

    document.getElementById("dropzoneTitle").innerText = "PDF selected: " + file.name;
    document.getElementById("dropzoneSub").innerText = "Click to choose a different PDF file";
}

function clearSelectedFile() {
    adminState.selectedFile = null;
    document.getElementById("adminFileInput").value = "";
    document.getElementById("filePreviewCard").classList.add("d-none");
    document.getElementById("dropzoneTitle").innerText = "Click or drag & drop PDF circular here";
    document.getElementById("dropzoneSub").innerText = "Supports official college notices, circulars, and exam timetables (PDF format only)";
}

function clearUploadForm() {
    clearSelectedFile();
    document.getElementById("uploadTitle").value = "";
    document.getElementById("uploadCategory").value = "Academic";
    document.getElementById("uploadBranch").value = "";
    document.getElementById("uploadSemester").value = "";
    document.getElementById("uploadDeadline").value = "";
    document.getElementById("uploadAction").value = "";
}


/* =========================================================
   4. UPLOAD DOCUMENT VIA ADMIN API
   ========================================================= */

async function handleUploadSubmit(event) {
    event.preventDefault();

    if (!adminState.selectedFile) {
        showAdminToast("Please select a PDF document first", true);
        return;
    }

    if (!adminState.token) {
        showAdminToast("Admin authorization token missing. Please log in again.", true);
        showLoginView();
        return;
    }

    const formData = new FormData();
    formData.append("file", adminState.selectedFile);

    const title = document.getElementById("uploadTitle").value.trim();
    if (title) formData.append("title", title);

    const category = document.getElementById("uploadCategory").value;
    if (category) formData.append("category", category);

    const branch = document.getElementById("uploadBranch").value;
    if (branch) formData.append("eligible_branch", branch);

    const semester = document.getElementById("uploadSemester").value;
    if (semester) formData.append("eligible_semester", semester);

    const deadline = document.getElementById("uploadDeadline").value.trim();
    if (deadline) formData.append("deadline", deadline);

    const action = document.getElementById("uploadAction").value;
    if (action) formData.append("action", action);

    const progressDiv = document.getElementById("uploadProgress");
    const submitBtn = document.getElementById("submitUploadBtn");

    progressDiv.classList.remove("d-none");
    submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE}/upload`, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${adminState.token}`
            },
            body: formData
        });

        const result = await response.json();
        progressDiv.classList.add("d-none");
        submitBtn.disabled = false;

        if (response.ok) {
            showAdminToast(result.message || "Circular uploaded and published successfully!");
            clearUploadForm();
            loadAdminStats();
            loadAdminDocuments();
        } else {
            showAdminToast(result.message || "Upload failed", true);
            if (response.status === 401) {
                clearAdminAuth();
                showLoginView();
            }
        }
    } catch (err) {
        progressDiv.classList.add("d-none");
        submitBtn.disabled = false;
        console.error(err);
        showAdminToast("Could not connect to backend server", true);
    }
}


/* =========================================================
   5. LOAD STATS & DOCUMENT LIST
   ========================================================= */

async function loadAdminStats() {
    if (!adminState.token) return;

    try {
        const response = await fetch(`${API_BASE}/admin/stats`, {
            headers: {
                "Authorization": `Bearer ${adminState.token}`
            }
        });

        if (response.ok) {
            const stats = await response.json();
            document.getElementById("statTotalDocs").innerText = stats.total_documents ?? 0;
            document.getElementById("statTotalStudents").innerText = stats.total_students ?? 0;
            document.getElementById("statTotalCategories").innerText = stats.total_categories ?? 0;
        }
    } catch (err) {
        console.warn("Stats fetch failed:", err);
    }
}

async function loadAdminDocuments() {
    const tbody = document.getElementById("documentsTableBody");
    tbody.innerHTML = `
        <tr>
            <td colspan="7" class="text-center py-4 text-muted small">
                <div class="spinner-border spinner-border-sm text-primary me-2"></div>
                Fetching published circulars...
            </td>
        </tr>
    `;

    try {
        const response = await fetch(`${API_BASE}/documents`);
        if (response.ok) {
            adminState.documents = await response.json();
            renderDocumentsTable(adminState.documents);
        } else {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center py-4 text-danger small">
                        Failed to load circulars. Status code: ${response.status}
                    </td>
                </tr>
            `;
        }
    } catch (err) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4 text-danger small">
                    Could not connect to backend API at ${API_BASE}
                </td>
            </tr>
        `;
    }
}

function renderDocumentsTable(docs) {
    const tbody = document.getElementById("documentsTableBody");
    const countBadge = document.getElementById("tableCountBadge");
    countBadge.innerText = docs.length;

    if (!docs || docs.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-5 text-muted">
                    <span class="material-symbols-outlined fs-2 text-secondary mb-2 d-block">folder_open</span>
                    <p class="mb-0 fw-medium">No circulars found</p>
                    <small>Upload your first PDF document using the form above.</small>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = docs.map(doc => {
        const catBadge = getCategoryBadgeClass(doc.category);
        const pdfLink = doc.file_name ? `${API_BASE}/uploads/${encodeURIComponent(doc.file_name)}` : "#";
        const uploadDate = doc.upload_date ? doc.upload_date.split(" ")[0] : "—";
        const adminUploader = doc.uploaded_by_admin || "admin";

        return `
            <tr class="table-doc-row">
                <td class="ps-4 fw-bold text-secondary font-monospace small">#${doc.id}</td>
                <td>
                    <div class="fw-semibold text-dark">${escapeHtml(doc.title)}</div>
                    <div class="d-flex align-items-center gap-2 small text-muted font-monospace" style="font-size: 11px;">
                        <span class="material-symbols-outlined" style="font-size: 13px;">attach_file</span>
                        <span>${escapeHtml(doc.file_name || "document.pdf")}</span>
                    </div>
                </td>
                <td>
                    <span class="badge ${catBadge} rounded-pill px-2 py-1">${escapeHtml(doc.category || "General")}</span>
                </td>
                <td>
                    <div class="small fw-medium">${escapeHtml(doc.eligible_branch || "All Branches")}</div>
                    <div class="text-muted" style="font-size: 11px;">${escapeHtml(doc.eligible_semester || "All Semesters")}</div>
                </td>
                <td>
                    <div class="small fw-semibold text-primary d-flex align-items-center gap-1">
                        <span class="material-symbols-outlined" style="font-size: 14px;">flag</span>
                        <span>${escapeHtml(doc.action || "Notification")}</span>
                    </div>
                    <div class="text-muted" style="font-size: 11px;">Due: ${escapeHtml(doc.deadline || "Not Specified")}</div>
                </td>
                <td>
                    <div class="small text-secondary fw-semibold">${escapeHtml(adminUploader)}</div>
                    <div class="text-muted" style="font-size: 11px;">${uploadDate}</div>
                </td>
                <td class="text-end pe-4">
                    <div class="d-inline-flex gap-1">
                        <a href="${pdfLink}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary py-1 px-2" title="View / Download PDF">
                            <span class="material-symbols-outlined fs-6 align-middle">open_in_new</span>
                            <span class="small align-middle d-none d-lg-inline">PDF</span>
                        </a>
                        <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2" onclick="confirmDeleteDoc(${doc.id}, '${escapeQuote(doc.title)}', '${escapeQuote(doc.file_name)}')" title="Delete Circular">
                            <span class="material-symbols-outlined fs-6 align-middle">delete</span>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");
}

function filterDocumentsTable() {
    const searchVal = (document.getElementById("docSearchInput").value || "").toLowerCase().trim();
    const catVal = document.getElementById("docFilterCategory").value;

    const filtered = adminState.documents.filter(doc => {
        const matchesCategory = catVal === "All" || (doc.category && doc.category.toLowerCase().includes(catVal.toLowerCase()));
        const matchesSearch = !searchVal ||
            (doc.title && doc.title.toLowerCase().includes(searchVal)) ||
            (doc.file_name && doc.file_name.toLowerCase().includes(searchVal)) ||
            (doc.eligible_branch && doc.eligible_branch.toLowerCase().includes(searchVal)) ||
            (doc.eligible_semester && doc.eligible_semester.toLowerCase().includes(searchVal)) ||
            (doc.action && doc.action.toLowerCase().includes(searchVal)) ||
            (doc.deadline && doc.deadline.toLowerCase().includes(searchVal));

        return matchesCategory && matchesSearch;
    });

    renderDocumentsTable(filtered);
}

function getCategoryBadgeClass(category) {
    const c = (category || "").toLowerCase();
    if (c.includes("scholarship")) return "badge-scholarship";
    if (c.includes("internship")) return "badge-internship";
    if (c.includes("exam")) return "badge-examination";
    return "bg-secondary bg-opacity-10 text-secondary";
}

function refreshAdminData() {
    loadAdminStats();
    loadAdminDocuments();
    showAdminToast("Data refreshed");
}


/* =========================================================
   6. DELETE DOCUMENT
   ========================================================= */

function confirmDeleteDoc(id, title, fileName) {
    adminState.pendingDeleteId = id;
    document.getElementById("deleteDocTitle").innerText = title;
    document.getElementById("deleteDocMeta").innerText = `File: ${fileName} • Document ID: #${id}`;

    const modal = new bootstrap.Modal(document.getElementById("deleteDocModal"));
    modal.show();
}

async function executeDeleteDocument() {
    if (!adminState.pendingDeleteId) return;

    const deleteBtn = document.getElementById("confirmDeleteBtn");
    deleteBtn.disabled = true;
    deleteBtn.innerText = "Deleting...";

    try {
        const response = await fetch(`${API_BASE}/documents/${adminState.pendingDeleteId}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${adminState.token}`
            }
        });

        const data = await response.json();
        deleteBtn.disabled = false;
        deleteBtn.innerText = "Delete Circular";

        const modalEl = document.getElementById("deleteDocModal");
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();

        if (response.ok) {
            showAdminToast("Circular deleted successfully");
            adminState.pendingDeleteId = null;
            loadAdminStats();
            loadAdminDocuments();
        } else {
            showAdminToast(data.message || "Failed to delete circular", true);
        }
    } catch (err) {
        deleteBtn.disabled = false;
        deleteBtn.innerText = "Delete Circular";
        showAdminToast("Error connecting to server", true);
    }
}


/* =========================================================
   7. CHANGE PASSWORD
   ========================================================= */

function openChangePasswordModal() {
    document.getElementById("changePasswordForm").reset();
    document.getElementById("passwordAlert").classList.add("d-none");
    const modal = new bootstrap.Modal(document.getElementById("changePasswordModal"));
    modal.show();
}

async function handleChangePasswordSubmit(event) {
    event.preventDefault();
    const alertBox = document.getElementById("passwordAlert");
    alertBox.classList.add("d-none");

    const oldPassword = document.getElementById("oldPassword").value;
    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (newPassword !== confirmPassword) {
        alertBox.innerText = "New password and confirmation do not match.";
        alertBox.classList.remove("d-none");
        return;
    }

    if (newPassword.length < 6) {
        alertBox.innerText = "New password must be at least 6 characters.";
        alertBox.classList.remove("d-none");
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/admin/change-password`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${adminState.token}`
            },
            body: JSON.stringify({
                old_password: oldPassword,
                new_password: newPassword
            })
        });

        const data = await response.json();
        if (response.ok) {
            const modalEl = document.getElementById("changePasswordModal");
            const modalInstance = bootstrap.Modal.getInstance(modalEl);
            if (modalInstance) modalInstance.hide();
            showAdminToast("Admin password changed successfully!");
        } else {
            alertBox.innerText = data.message || "Could not update password.";
            alertBox.classList.remove("d-none");
        }
    } catch (err) {
        alertBox.innerText = "Network error connecting to backend.";
        alertBox.classList.remove("d-none");
    }
}


/* =========================================================
   8. TOAST & STRING HELPERS
   ========================================================= */

function showAdminToast(msg, isError = false) {
    const toastEl = document.getElementById("adminToast");
    const msgEl = document.getElementById("adminToastMessage");
    if (!toastEl || !msgEl) return;

    msgEl.innerText = msg;
    if (isError) {
        toastEl.classList.remove("bg-dark");
        toastEl.classList.add("bg-danger");
    } else {
        toastEl.classList.remove("bg-danger");
        toastEl.classList.add("bg-dark");
    }

    const toast = new bootstrap.Toast(toastEl, { delay: 3500 });
    toast.show();
}

function escapeHtml(text) {
    if (!text) return "";
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escapeQuote(text) {
    if (!text) return "";
    return String(text).replace(/'/g, "\\'").replace(/"/g, "&quot;");
}
