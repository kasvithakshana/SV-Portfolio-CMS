// LOGIN FORM

const loginForm = document.getElementById("loginForm");

const loginButton = document.getElementById("loginButton");

const message = document.getElementById("message");


// SHOW / HIDE PASSWORD

document.getElementById("togglePassword").addEventListener("click", function () {

    const password = document.getElementById("password");

    if (password.type === "password") {

        password.type = "text";

        this.textContent = "Hide";

    } else {

        password.type = "password";

        this.textContent = "Show";

    }

});


// LOGIN FUNCTION

loginForm.addEventListener("submit", async function (e) {

    e.preventDefault();

    const email = document.getElementById("email").value.trim();

    const password = document.getElementById("password").value;

    loginButton.disabled = true;

    loginButton.textContent = "Signing in...";

    message.textContent = "";


    try {

        // SUPABASE LOGIN

        const { data, error } = await supabaseClient.auth.signInWithPassword({

            email: email,

            password: password

        });


        if (error) throw error;


        const user = data.user;


        // CHECK ADMIN ACCESS

        const { data: admin, error: adminError } = await supabaseClient

            .from("admin_users")

            .select("user_id")

            .eq("user_id", user.id)

            .maybeSingle();


        if (adminError) throw adminError;


        // NOT AN ADMIN

        if (!admin) {

            await supabaseClient.auth.signOut();

            throw new Error("Access denied. You are not an authorized admin.");

        }


        // LOGIN SUCCESS

        message.style.color = "#65d6a0";

        message.textContent = "Login successful! Redirecting...";


        setTimeout(() => {

            window.location.href = "dashboard.html";

        }, 1000);


    }

    catch (error) {

        message.style.color = "#ff7070";

        message.textContent = error.message;

        loginButton.disabled = false;

        loginButton.textContent = "Sign In →";

    }

});