const API_BASE = window.location.protocol === "file:" ? "http://127.0.0.1:5000" : "";
const form = document.getElementById("loginForm");
const message = document.getElementById("message");

form.addEventListener("submit", async function (event) {

    event.preventDefault();

    const loginData = {
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
    };

    try {

        const response = await fetch(
            `${API_BASE}/login`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(loginData)
            }
        );

        const result = await response.json();

        if (response.ok) {

            localStorage.setItem(
                "student",
                JSON.stringify(result.student)
            );

            message.innerText = "Login successful";

            message.className =
                "mt-3 text-center text-success";

            setTimeout(function () {
                window.location.href = "index.html";
            }, 700);

        } else {

            message.innerText = result.message;

            message.className =
                "mt-3 text-center text-danger";
        }

    } catch (error) {

        message.innerText =
            "Could not connect to SmartInfo server";

        message.className =
            "mt-3 text-center text-danger";
    }
});


/* =========================================================
   RESET PASSWORD – 3-Step Flow
   Step 1: Enter email (check if account exists)
   Step 2: Verify enrollment number
   Step 3: Set new password
   ========================================================= */

let resetState = {
    email: "",
    enrollmentVerified: false
};

// Reset modal state every time it opens
const resetModalEl = document.getElementById("resetPasswordModal");
if (resetModalEl) {
    resetModalEl.addEventListener("show.bs.modal", function () {
        resetState = { email: "", enrollmentVerified: false };
        document.getElementById("resetEmail").value = "";
        document.getElementById("resetEnrollment").value = "";
        document.getElementById("resetNewPassword").value = "";
        document.getElementById("resetConfirmPassword").value = "";
        document.getElementById("resetAlert").classList.add("d-none");
        document.getElementById("resetSuccess").classList.add("d-none");
        goToResetStep(1);
    });
}

function showResetAlert(msg) {
    const alert = document.getElementById("resetAlert");
    alert.innerText = msg;
    alert.classList.remove("d-none");
    document.getElementById("resetSuccess").classList.add("d-none");
}

function showResetSuccess(msg) {
    const success = document.getElementById("resetSuccess");
    success.innerText = msg;
    success.classList.remove("d-none");
    document.getElementById("resetAlert").classList.add("d-none");
}

function hideResetAlerts() {
    document.getElementById("resetAlert").classList.add("d-none");
    document.getElementById("resetSuccess").classList.add("d-none");
}

function goToResetStep(step) {
    hideResetAlerts();

    // Hide all steps
    document.querySelectorAll(".reset-step").forEach(function (el) {
        el.classList.remove("active");
    });

    // Show target step
    document.getElementById("resetStep" + step).classList.add("active");

    // Update step dots
    for (let i = 1; i <= 3; i++) {
        const dot = document.getElementById("stepDot" + i);
        dot.classList.remove("active", "completed");

        if (i < step) {
            dot.classList.add("completed");
        } else if (i === step) {
            dot.classList.add("active");
        }
    }
}


// Step 1: Verify email exists
async function handleResetStep1() {
    const email = document.getElementById("resetEmail").value.trim();
    const btn = document.getElementById("resetStep1Btn");

    if (!email) {
        showResetAlert("Please enter your email address.");
        return;
    }

    btn.disabled = true;
    btn.innerText = "Checking...";

    try {
        const response = await fetch(`${API_BASE}/reset-password/verify-email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email })
        });

        const data = await response.json();
        btn.disabled = false;
        btn.innerText = "Continue";

        if (response.ok) {
            resetState.email = email;
            document.getElementById("resetEmailDisplay").innerText = email;
            goToResetStep(2);
        } else {
            showResetAlert(data.message || "No account found with this email.");
        }
    } catch (err) {
        btn.disabled = false;
        btn.innerText = "Continue";
        showResetAlert("Could not connect to server. Please try again.");
    }
}


// Step 2: Verify enrollment number
async function handleResetStep2() {
    const enrollment = document.getElementById("resetEnrollment").value.trim();
    const btn = document.getElementById("resetStep2Btn");

    if (!enrollment) {
        showResetAlert("Please enter your enrollment number.");
        return;
    }

    btn.disabled = true;
    btn.innerText = "Verifying...";

    try {
        const response = await fetch(`${API_BASE}/reset-password/verify-enrollment`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: resetState.email,
                enrollment_no: enrollment
            })
        });

        const data = await response.json();
        btn.disabled = false;
        btn.innerText = "Verify";

        if (response.ok) {
            resetState.enrollmentVerified = true;
            goToResetStep(3);
        } else {
            showResetAlert(data.message || "Enrollment number does not match.");
        }
    } catch (err) {
        btn.disabled = false;
        btn.innerText = "Verify";
        showResetAlert("Could not connect to server. Please try again.");
    }
}


// Step 3: Set new password
async function handleResetStep3() {
    const newPassword = document.getElementById("resetNewPassword").value;
    const confirmPassword = document.getElementById("resetConfirmPassword").value;
    const btn = document.getElementById("resetStep3Btn");

    if (!newPassword || !confirmPassword) {
        showResetAlert("Please fill in both password fields.");
        return;
    }

    if (newPassword.length < 6) {
        showResetAlert("Password must be at least 6 characters long.");
        return;
    }

    if (newPassword !== confirmPassword) {
        showResetAlert("Passwords do not match. Please re-enter.");
        return;
    }

    if (!resetState.enrollmentVerified) {
        showResetAlert("Verification incomplete. Please start over.");
        goToResetStep(1);
        return;
    }

    btn.disabled = true;
    btn.innerText = "Resetting...";

    try {
        const response = await fetch(`${API_BASE}/reset-password`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: resetState.email,
                enrollment_no: document.getElementById("resetEnrollment").value.trim(),
                new_password: newPassword
            })
        });

        const data = await response.json();
        btn.disabled = false;
        btn.innerText = "Reset Password";

        if (response.ok) {
            // Hide all steps and show success
            document.querySelectorAll(".reset-step").forEach(function (el) {
                el.classList.remove("active");
            });

            // Mark all dots as completed
            for (let i = 1; i <= 3; i++) {
                const dot = document.getElementById("stepDot" + i);
                dot.classList.remove("active");
                dot.classList.add("completed");
            }

            showResetSuccess("Password reset successfully! You can now log in with your new password.");

            // Close modal after a short delay
            setTimeout(function () {
                const modal = bootstrap.Modal.getInstance(resetModalEl);
                if (modal) modal.hide();
            }, 2500);
        } else {
            showResetAlert(data.message || "Could not reset password. Please try again.");
        }
    } catch (err) {
        btn.disabled = false;
        btn.innerText = "Reset Password";
        showResetAlert("Could not connect to server. Please try again.");
    }
}