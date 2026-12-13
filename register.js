const API_BASE = window.location.protocol === "file:" ? "http://127.0.0.1:5000" : "";
const form = document.getElementById("registerForm");
const message = document.getElementById("message");


form.addEventListener("submit", async function (event) {

    event.preventDefault();


    const student = {

        name: document.getElementById("name").value,

        enrollment_no:
            document.getElementById("enrollment").value,

        email:
            document.getElementById("email").value,

        password:
            document.getElementById("password").value,

        branch:
            document.getElementById("branch").value,

        semester:
            document.getElementById("semester").value

    };


    try {

        const response = await fetch(
            `${API_BASE}/register`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(student)
            }
        );


        const result = await response.json();


        message.innerText = result.message;


        if (response.ok) {

            message.innerText = result.message + "! Redirecting to login...";

            message.className =
                "mt-3 text-center text-success";

            form.reset();

            setTimeout(function () {
                window.location.href = "login.html";
            }, 1000);

        } else {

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