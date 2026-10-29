/**
 * SmartInfo – Frontend Logic
 * Uses real logged-in student data from localStorage
 * Beginner-friendly Vanilla JavaScript
 */


/* =========================================================
   1. GET LOGGED-IN STUDENT
   ========================================================= */

const loggedInStudent = JSON.parse(
    localStorage.getItem("student")
);


// If user is not logged in, send them to login page
if (!loggedInStudent) {
    window.location.href = "login.html";
}


/* =========================================================
   2. APPLICATION STATE
   ========================================================= */

const state = {

    currentTab: "dashboard",

    selectedCircularId: "mysy-2026",

    activeCategory: "All",

    isProcessing: false,


    // REAL STUDENT DATA FROM LOGIN
    profile: {

        name: loggedInStudent.name,

        enrollmentNo:
            loggedInStudent.enrollment_no,

        semester:
            loggedInStudent.semester,

        discipline:
            loggedInStudent.branch,

        email:
            loggedInStudent.email,

        // These are temporary because they are not
        // stored in our database yet
        program: "Diploma",

        college:
            "Apollo Institute of Engineering & Technology"
    },


    circulars: []
};



/* =========================================================
   3. SWITCH TAB
   ========================================================= */

function switchTab(tabName) {

    state.currentTab = tabName;


    // Change active navigation button
    document
        .querySelectorAll(".si-nav-link")
        .forEach(link => {

            link.classList.toggle(
                "active",
                link.dataset.tab === tabName
            );

        });


    const contentArea =
        document.getElementById("appContent");


    if (!contentArea) {
        return;
    }


    if (tabName === "dashboard") {

        renderDashboard(contentArea);

    }

    else if (tabName === "documents") {

        renderDocumentDetail(
            contentArea,
            state.selectedCircularId
        );

    }

    else if (tabName === "upload") {

        renderUpload(contentArea);

    }


    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}



/* =========================================================
   4. OPEN CIRCULAR
   ========================================================= */

function openCircular(circularId) {
    state.selectedCircularId = String(circularId);
    switchTab("documents");
}


/* =========================================================
   5. CATEGORY FILTER & DATA LOADING
   ========================================================= */

function setFilter(category) {
    state.activeCategory = category;
    renderDashboard(document.getElementById("appContent"));
}

function formatCircular(doc) {
    // If it's already a full demo circular, keep it
    if (doc.whyRelevant && doc.actionSteps && doc.whatChanged) {
        return doc;
    }

    const title = doc.title || "College Circular";
    const category = doc.category || "General";
    const deadline = doc.deadline || doc.deadlineDate || "Not Specified";
    const action = doc.action || "Notification";
    const branch = doc.eligible_branch || "All Branches";
    const sem = doc.eligible_semester || "All Semesters";

    const student = state.profile || {};
    const why = [];
    if (branch === "All Branches" || (student.discipline && branch.toLowerCase().includes(student.discipline.toLowerCase()))) {
        why.push(`Applicable for ${branch} students.`);
    } else {
        why.push(`Target Branch: ${branch}`);
    }
    if (sem === "All Semesters" || (student.semester && sem.includes(String(student.semester)))) {
        why.push(`Applicable for ${sem}.`);
    } else {
        why.push(`Target Semester: ${sem}`);
    }

    return {
        id: String(doc.id),
        title: title,
        category: category,
        circularNo: doc.file_name ? doc.file_name.replace(".pdf", "") : "GTU/CIRC/2026",
        publishDate: doc.upload_date ? doc.upload_date.split(" ")[0] : "Recent",
        issuer: "College Administration",
        deadlineDate: deadline,
        daysRemaining: doc.daysRemaining !== undefined ? doc.daysRemaining : 7,
        summary: doc.summary || `Official notification regarding ${title}. Relevant for ${branch}, ${sem}. Action: ${action}.`,
        keyAction: doc.keyAction || `Action required: ${action} before ${deadline}.`,
        whyRelevant: doc.whyRelevant || why,
        whatChanged: doc.whatChanged || [],
        actionSteps: doc.actionSteps || [
            "Download and review the circular document.",
            `Complete ${action} as specified.`,
            "Contact your department mentor or student section for queries."
        ]
    };
}

async function loadDocuments() {
    try {
        const response = await fetch("http://127.0.0.1:5000/documents");
        if (response.ok) {
            const documents = await response.json();
            const formatted = documents.map(formatCircular);
            const samples = typeof sampleCirculars !== "undefined" ? sampleCirculars : [];
            state.circulars = [...formatted, ...samples];
        } else {
            state.circulars = typeof sampleCirculars !== "undefined" ? sampleCirculars : [];
        }
    } catch (error) {
        console.warn("Could not load documents from server, using demo circulars:", error);
        state.circulars = typeof sampleCirculars !== "undefined" ? sampleCirculars : [];
    }

    if (state.circulars.length > 0 && !state.circulars.some(c => String(c.id) === String(state.selectedCircularId))) {
        state.selectedCircularId = String(state.circulars[0].id);
    }
}

/* =========================================================
   6. DASHBOARD
   ========================================================= */

function renderDashboard(container) {


    const filteredCirculars =

        state.activeCategory === "All"

            ? state.circulars

            : state.circulars.filter(
                circular =>
                    circular.category ===
                    state.activeCategory
            );


    const categories = [

        "All",

        "Scholarship",

        "Internship",

        "Examination"

    ];


    container.innerHTML = `


        <!-- STUDENT GREETING -->

        <div
            class="si-card p-4 mb-4 bg-primary text-white shadow-sm"
            style="
                border-radius: 12px;
                background:
                linear-gradient(
                    135deg,
                    #0037b0 0%,
                    #1e40af 100%
                );
            "
        >

            <div
                class="
                    d-flex
                    flex-column
                    flex-md-row
                    justify-content-between
                    align-items-md-center
                    gap-3
                "
            >

                <div>

                    <span
                        class="
                            badge
                            bg-white
                            text-primary
                            mb-2
                            px-2
                            py-1
                            fw-bold
                        "
                    >
                        Personalized Guidance
                    </span>


                    <h2 class="h4 fw-bold mb-1">

                        Hello, ${state.profile.name} 👋

                    </h2>


                    <p
                        class="
                            mb-0
                            opacity-75
                            small
                        "
                    >

                        ${state.profile.program}
                        •

                        ${state.profile.discipline}

                        (Sem ${state.profile.semester})

                        •

                        ${state.profile.college}

                    </p>

                </div>


                <div>

                    <button
                        class="
                            btn
                            btn-light
                            btn-sm
                            fw-semibold
                            shadow-sm
                        "
                        onclick="
                            switchTab('upload')
                        "
                    >

                        <span
                            class="
                                material-symbols-outlined
                                align-middle
                                fs-6
                                me-1
                            "
                        >
                            upload_file
                        </span>

                        Upload New Circular

                    </button>

                </div>

            </div>

        </div>



        <!-- CATEGORY FILTER -->

        <div
            class="
                d-flex
                flex-wrap
                gap-2
                mb-4
                align-items-center
            "
        >

            <small
                class="
                    text-muted
                    fw-semibold
                    me-2
                "
            >

                Filter by Category:

            </small>


            ${categories.map(category => `

                <button

                    class="
                        btn
                        btn-sm

                        ${state.activeCategory === category

            ? "btn-primary"

            : "btn-outline-secondary"
        }
                    "

                    onclick="
                        setFilter('${category}')
                    "

                    style="
                        border-radius: 20px;
                    "
                >

                    ${category}

                </button>

            `).join("")}

        </div>



        <!-- CIRCULAR CARDS -->

        <div class="row g-3">

            ${filteredCirculars.map(circular => `


                <div
                    class="
                        col-12
                        col-md-6
                        col-lg-4
                    "
                >


                    <div
                        class="
                            si-card
                            si-card-hover
                            h-100
                            p-3
                            d-flex
                            flex-column
                            justify-content-between
                            shadow-sm
                        "
                    >


                        <div>


                            <div
                                class="
                                    d-flex
                                    justify-content-between
                                    align-items-center
                                    mb-2
                                "
                            >


                                <span
                                    class="
                                        badge

                                        badge-${circular.category.toLowerCase()}

                                        px-2
                                        py-1
                                        rounded
                                    "
                                >

                                    ${circular.category}

                                </span>


                                <span
                                    class="
                                        badge

                                        ${circular.daysRemaining <= 3

                ? "bg-danger"

                : "bg-warning text-dark"
            }

                                        px-2
                                        py-1
                                    "
                                >

                                    ${circular.daysRemaining}
                                    days left

                                </span>

                            </div>



                            <h3
                                class="
                                    h6
                                    fw-bold
                                    mb-2
                                    text-dark
                                "
                            >

                                ${circular.title}

                            </h3>


                            <p
                                class="
                                    text-muted
                                    small
                                    mb-2
                                    lh-sm
                                "
                            >

                                ${circular.summary}

                            </p>



                            <div
                                class="
                                    bg-light
                                    p-2
                                    rounded
                                    small
                                    mb-3
                                "
                            >

                                <div
                                    class="text-secondary"
                                    style="font-size: 11px;"
                                >

                                    DEADLINE

                                </div>


                                <div
                                    class="
                                        fw-semibold
                                        text-danger
                                    "
                                >

                                    ${circular.deadlineDate}

                                </div>

                            </div>

                        </div>



                        <button
                            class="
                                btn
                                btn-outline-primary
                                btn-sm
                                w-100
                                fw-semibold
                            "
                            onclick="
                                openCircular(
                                    '${circular.id}'
                                )
                            "
                        >

                            View SmartInfo Result →

                        </button>


                    </div>

                </div>


            `).join("")}

        </div>

    `;
}



/* =========================================================
   7. SMARTINFO DOCUMENT RESULT
   ========================================================= */

function renderDocumentDetail(
    container,
    circularId
) {


    const circular =
        state.circulars.find(
            c => String(c.id) === String(circularId)
        )
        || state.circulars[0];

    if (!circular) {
        container.innerHTML = `
            <div class="si-card p-5 text-center shadow-sm">
                <span class="material-symbols-outlined fs-1 text-muted mb-2">description</span>
                <h3 class="h5 fw-bold text-dark">No Document Selected</h3>
                <p class="text-muted small mb-3">Please select a circular from the dashboard or upload a new one.</p>
                <button class="btn btn-primary btn-sm" onclick="switchTab('dashboard')">
                    Back to Dashboard
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = `


        <!-- TOP BAR -->

        <div
            class="
                d-flex
                justify-content-between
                align-items-center
                mb-3
            "
        >


            <button
                class="
                    btn
                    btn-sm
                    btn-outline-secondary
                "
                onclick="
                    switchTab('dashboard')
                "
            >

                ← Back to All Circulars

            </button>


            <span
                class="
                    badge

                    badge-${circular.category.toLowerCase()}

                    px-3
                    py-1
                    fs-6
                "
            >

                ${circular.category}

            </span>

        </div>



        <!-- DOCUMENT HEADER -->

        <div
            class="
                si-card
                p-4
                mb-3
                shadow-sm
                border-start
                border-4
                border-primary
            "
        >


            <div
                class="
                    d-flex
                    flex-wrap
                    justify-content-between
                    align-items-start
                    gap-2
                    mb-2
                "
            >


                <h2
                    class="
                        h5
                        fw-bold
                        text-dark
                        mb-0
                    "
                >

                    ${circular.title}

                </h2>


                <span
                    class="
                        badge

                        ${circular.daysRemaining <= 3

            ? "bg-danger"

            : "bg-warning text-dark"
        }

                        px-2
                        py-1
                    "
                >

                    Deadline:
                    ${circular.deadlineDate}

                    (${circular.daysRemaining}
                    days left)

                </span>

            </div>



            <div
                class="
                    small
                    text-muted
                    mb-2
                "
            >

                <span>

                    Circular No:

                    <strong>
                        ${circular.circularNo}
                    </strong>

                </span>

                •

                <span>

                    Issued by:

                    <strong>
                        ${circular.issuer}
                    </strong>

                </span>

                •

                <span>

                    Published:
                    ${circular.publishDate}

                </span>

            </div>



            <p
                class="
                    text-dark
                    small
                    mb-0
                "
            >

                ${circular.summary}

            </p>

        </div>



        <!-- KEY ACTION -->

        <div
            class="
                alert
                alert-primary
                d-flex
                align-items-center
                gap-2
                mb-4
            "
        >

            <span
                class="
                    material-symbols-outlined
                    fs-4
                    text-primary
                "
            >

                priority_high

            </span>


            <div>

                <strong>
                    Key Action Required:
                </strong>

                ${circular.keyAction}

            </div>

        </div>



        <div
            class="
                row
                g-4
                mb-4
            "
        >


            <!-- WHY RELEVANT -->

            <div
                class="
                    col-12
                    col-md-6
                "
            >


                <div
                    class="
                        si-card
                        p-4
                        h-100
                        shadow-sm
                        border-start
                        border-4
                        border-success
                    "
                >


                    <div
                        class="
                            d-flex
                            align-items-center
                            gap-2
                            mb-3
                        "
                    >

                        <span
                            class="
                                material-symbols-outlined
                                text-success
                            "
                        >

                            verified

                        </span>


                        <h3
                            class="
                                h6
                                fw-bold
                                mb-0
                                text-success
                            "
                        >

                            Why is this relevant to you?

                        </h3>

                    </div>



                    <p
                        class="
                            small
                            text-muted
                            mb-3
                        "
                    >

                        Matched against your profile:

                        <strong>

                            ${state.profile.discipline}

                            Sem
                            ${state.profile.semester}

                        </strong>

                    </p>



                    <ul
                        class="
                            list-unstyled
                            mb-0
                        "
                    >


                        ${(circular.whyRelevant && circular.whyRelevant.length > 0)
                            ? circular.whyRelevant.map(item => `
                                <li class="d-flex align-items-start gap-2 mb-2 small">
                                    <span class="material-symbols-outlined text-success fs-6 mt-1">check_circle</span>
                                    <span>${item}</span>
                                </li>
                            `).join("")
                            : `
                                <li class="d-flex align-items-start gap-2 mb-2 small">
                                    <span class="material-symbols-outlined text-success fs-6 mt-1">check_circle</span>
                                    <span>Eligible for all students</span>
                                </li>
                            `
                        }

                    </ul>

                </div>

            </div>



            <!-- ACTION STEPS -->

            <div
                class="
                    col-12
                    col-md-6
                "
            >


                <div
                    class="
                        si-card
                        p-4
                        h-100
                        shadow-sm
                        border-start
                        border-4
                        border-info
                    "
                >


                    <div
                        class="
                            d-flex
                            align-items-center
                            gap-2
                            mb-3
                        "
                    >

                        <span
                            class="
                                material-symbols-outlined
                                text-primary
                            "
                        >

                            checklist

                        </span>


                        <h3
                            class="
                                h6
                                fw-bold
                                mb-0
                                text-primary
                            "
                        >

                            Next Action Steps

                        </h3>

                    </div>



                    <ol
                        class="
                            ps-3
                            mb-0
                        "
                    >

                        ${(circular.actionSteps && circular.actionSteps.length > 0)
                            ? circular.actionSteps.map(step => `
                                <li class="small mb-2 text-dark">${step}</li>
                            `).join("")
                            : `
                                <li class="small mb-2 text-dark">Review the circular guidelines carefully.</li>
                            `
                        }

                    </ol>

                </div>

            </div>

        </div>



        <!-- WHAT CHANGED -->

        <div
            class="
                si-card
                p-4
                shadow-sm
                border-start
                border-4
                border-warning
                mb-4
            "
        >


            <div
                class="
                    d-flex
                    align-items-center
                    gap-2
                    mb-3
                "
            >

                <span
                    class="
                        material-symbols-outlined
                        text-warning
                    "
                >

                    update

                </span>


                <h3
                    class="
                        h6
                        fw-bold
                        mb-0
                        text-dark
                    "
                >

                    What Changed?

                </h3>

            </div>



            <p
                class="
                    small
                    text-muted
                    mb-3
                "
            >

                Important revisions detected
                between circular versions:

            </p>



            <div
                class="
                    row
                    g-3
                "
            >


                ${(circular.whatChanged && circular.whatChanged.length > 0)
                    ? circular.whatChanged.map(diff => `
                        <div class="col-12 col-md-4">
                            <div class="diff-box h-100">
                                <h4 class="fw-bold fs-6 mb-2 text-dark">${diff.title || 'Revision'}</h4>
                                <div class="mb-1">
                                    <small class="text-muted d-block" style="font-size: 11px;">PREVIOUS</small>
                                    <div class="diff-old">${diff.oldVal || '-'}</div>
                                </div>
                                <div class="mb-2">
                                    <small class="text-muted d-block" style="font-size: 11px;">UPDATED</small>
                                    <div class="diff-new">${diff.newVal || '-'}</div>
                                </div>
                                <small class="text-secondary d-block fst-italic" style="font-size: 11px;">ℹ️ ${diff.note || 'Revised field'}</small>
                            </div>
                        </div>
                    `).join("")
                    : `
                        <div class="col-12">
                            <div class="p-3 bg-light rounded text-muted small">
                                ℹ️ No previous version comparison detected for this circular.
                            </div>
                        </div>
                    `
                }

            </div>

        </div>

    `;
}



/* =========================================================
   8. UPLOAD DOCUMENT
   ========================================================= */

function renderUpload(container) {


    if (state.isProcessing) {


        container.innerHTML = `


            <div
                class="
                    si-card
                    p-5
                    text-center
                    shadow-sm
                    my-4
                "
            >


                <div
                    class="
                        si-spinner
                        mx-auto
                        mb-3
                    "
                >
                </div>


                <h3
                    class="
                        h5
                        fw-bold
                        text-dark
                        mb-2
                    "
                >

                    Processing Circular...

                </h3>


                <p
                    class="
                        text-muted
                        small
                        mb-0
                    "
                >

                    Extracting information

                    •

                    Checking profile

                    (
                    ${state.profile.discipline},
                    Sem
                    ${state.profile.semester}
                    )

                    •

                    Comparing changes

                </p>

            </div>

        `;


        return;
    }



    container.innerHTML = `


        <div
            class="
                row
                justify-content-center
            "
        >


            <div
                class="
                    col-12
                    col-lg-8
                "
            >


                <div
                    class="
                        si-card
                        p-4
                        p-md-5
                        shadow-sm
                    "
                >


                    <div
                        class="
                            text-center
                            mb-4
                        "
                    >

                        <span
                            class="
                                material-symbols-outlined
                                text-primary
                                fs-1
                                mb-2
                            "
                        >

                            upload_file

                        </span>


                        <h2
                            class="
                                h4
                                fw-bold
                            "
                        >

                            Upload College Circular

                        </h2>


                        <p
                            class="
                                text-muted
                                small
                                mb-0
                            "
                        >

                            Upload a PDF to identify
                            important information,
                            deadlines and relevance.

                        </p>

                    </div>



                    <div
                        class="
                            si-dropzone
                            mb-4
                        "

                        onclick="
                            document
                            .getElementById('fileInput')
                            .click()
                        "
                    >


                        <input
                            type="file"
                            id="fileInput"
                            accept=".pdf"
                            class="d-none"
                            onchange="
                                handleFileSelected(event)
                            "
                        >


                        <span
                            class="
                                material-symbols-outlined
                                text-primary
                                fs-2
                                mb-2
                            "
                        >

                            cloud_upload

                        </span>


                        <div
                            class="
                                fw-semibold
                                text-dark
                            "
                        >

                            Click to choose PDF

                        </div>


                        <small
                            class="
                                text-muted
                            "
                        >

                            PDF format only

                        </small>

                    </div>



                    <!-- TEMPORARY DEMO BUTTONS -->

                    <div
                        class="
                            bg-light
                            p-3
                            rounded
                        "
                    >


                        <small
                            class="
                                fw-bold
                                text-secondary
                                d-block
                                mb-2
                            "
                        >

                            Sample Documents

                        </small>


                        <div
                            class="
                                d-flex
                                flex-wrap
                                gap-2
                            "
                        >


                            <button
                                class="
                                    btn
                                    btn-sm
                                    btn-outline-primary
                                "
                                onclick="
                                    simulateUpload(
                                        'mysy-2026'
                                    )
                                "
                            >

                                MYSY Scholarship

                            </button>


                            <button
                                class="
                                    btn
                                    btn-sm
                                    btn-outline-primary
                                "
                                onclick="
                                    simulateUpload(
                                        'internship-2026'
                                    )
                                "
                            >

                                Internship Notice

                            </button>


                            <button
                                class="
                                    btn
                                    btn-sm
                                    btn-outline-primary
                                "
                                onclick="
                                    simulateUpload(
                                        'winter-exam-2026'
                                    )
                                "
                            >

                                Exam Notice

                            </button>


                        </div>

                    </div>


                </div>

            </div>

        </div>

    `;
}



/* =========================================================
   9. FILE SELECTION
   ========================================================= */

async function handleFileSelected(event) {

    const file = event.target.files && event.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
        showToast("Only PDF files are allowed");
        return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("uploaded_by", (loggedInStudent && loggedInStudent.id) ? loggedInStudent.id : 1);
    formData.append("category", "General");

    state.isProcessing = true;
    renderUpload(document.getElementById("appContent"));

    try {
        const response = await fetch("http://127.0.0.1:5000/upload", {
            method: "POST",
            body: formData
        });

        const result = await response.json();
        state.isProcessing = false;

        if (response.ok) {
            showToast(result.message || "Document uploaded successfully");
            await loadDocuments();
            if (result.id) {
                state.selectedCircularId = String(result.id);
            }
            switchTab("dashboard");
        } else {
            showToast(result.message || "Upload failed");
            renderUpload(document.getElementById("appContent"));
        }
    } catch (error) {
        state.isProcessing = false;
        console.error(error);
        showToast("Could not connect to backend server");
        renderUpload(document.getElementById("appContent"));
    }
}


/* =========================================================
   10. SIMULATE PROCESSING
   ========================================================= */

function simulateUpload(circularId) {


    state.isProcessing = true;

    state.selectedCircularId =
        circularId;


    renderUpload(
        document.getElementById(
            "appContent"
        )
    );


    setTimeout(() => {


        state.isProcessing =
            false;


        showToast(
            "Circular processed successfully!"
        );


        switchTab("documents");


    }, 1200);
}



/* =========================================================
   11. PROFILE MODAL
   ========================================================= */

function openProfileModal() {


    document
        .getElementById("profName")
        .value =
        state.profile.name;


    document
        .getElementById("profEnroll")
        .value =
        state.profile.enrollmentNo;


    document
        .getElementById("profSem")
        .value =
        state.profile.semester;


    document
        .getElementById("profBranch")
        .value =
        state.profile.discipline;


    document
        .getElementById("profCollege")
        .value =
        state.profile.college;


    const modalElement =
        document.getElementById(
            "profileModal"
        );


    const modal =
        bootstrap.Modal
            .getOrCreateInstance(
                modalElement
            );


    modal.show();
}



/* =========================================================
   12. SAVE PROFILE LOCALLY
   ========================================================= */

async function handleSaveProfile(event) {
    event.preventDefault();

    state.profile.name = document.getElementById("profName").value;
    state.profile.enrollmentNo = document.getElementById("profEnroll").value;
    state.profile.semester = Number(document.getElementById("profSem").value);
    state.profile.discipline = document.getElementById("profBranch").value;
    state.profile.college = document.getElementById("profCollege").value;

    const updatedStudent = {
        id: loggedInStudent.id,
        name: state.profile.name,
        enrollment_no: state.profile.enrollmentNo,
        email: loggedInStudent.email,
        branch: state.profile.discipline,
        semester: state.profile.semester
    };

    localStorage.setItem("student", JSON.stringify(updatedStudent));
    updateNavProfileChip();

    try {
        await fetch(`http://127.0.0.1:5000/profile/${loggedInStudent.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: state.profile.name,
                branch: state.profile.discipline,
                semester: state.profile.semester
            })
        });
    } catch (err) {
        console.warn("Could not sync profile to backend:", err);
    }

    const modalElement = document.getElementById("profileModal");
    const modal = bootstrap.Modal.getInstance(modalElement);
    if (modal) {
        modal.hide();
    }

    showToast("Profile updated!");
    switchTab(state.currentTab);
}



/* =========================================================
   13. NAVBAR PROFILE
   ========================================================= */

function updateNavProfileChip() {


    const avatar =
        document.getElementById(
            "navAvatar"
        );


    const name =
        document.getElementById(
            "navName"
        );


    const meta =
        document.getElementById(
            "navMeta"
        );


    if (avatar) {

        avatar.innerText =

            state.profile.name
                .charAt(0)
                .toUpperCase();

    }


    if (name) {

        name.innerText =
            state.profile.name;

    }


    if (meta) {

        meta.innerText =

            `Sem ${state.profile.semester} • ${state.profile.discipline}`;

    }
}



/* =========================================================
   14. TOAST
   ========================================================= */

function showToast(message) {


    const toastElement =
        document.getElementById(
            "appToast"
        );


    const messageElement =
        document.getElementById(
            "toastMessage"
        );


    if (
        toastElement &&
        messageElement
    ) {


        messageElement.innerText =
            message;


        const toast =

            bootstrap.Toast
                .getOrCreateInstance(
                    toastElement
                );


        toast.show();

    }
}



/* =========================================================
   15. LOGOUT
   ========================================================= */

function logout() {


    localStorage.removeItem(
        "student"
    );


    window.location.href =
        "login.html";
}



/* =========================================================
   16. INITIAL START
   ========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    async function () {

        updateNavProfileChip();

        await loadDocuments();

        switchTab("dashboard");
    }
);