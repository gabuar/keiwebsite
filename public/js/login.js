const form = document.querySelector("#login-form");
const message = document.querySelector("#form-message");
const button = form.querySelector(".btn");

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!form.email.value || !form.password.value) {
    message.classList.remove("success");
    message.textContent = "Please enter your email and password.";
    return;
  }

  button.disabled = true;
  message.classList.remove("success");
  message.textContent = "Signing in…";

  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.email.value,
        password: form.password.value,
        remember: form.remember.checked,
      }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      message.textContent = data.error || "Could not sign in.";
      button.disabled = false;
      return;
    }

    message.classList.add("success");
    message.textContent = "Welcome back!";
    location.assign("/?welcome=kei");
  } catch {
    message.textContent = "Network error. Please try again.";
    button.disabled = false;
  }
});