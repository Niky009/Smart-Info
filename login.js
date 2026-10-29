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
            "http://127.0.0.1:5000/login",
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