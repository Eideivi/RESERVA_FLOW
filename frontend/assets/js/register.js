/**
 * register.js — Lógica de la página de registro.
 */

guestGuard();

document.querySelectorAll(".toggle-pass").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.target);
    const icon = button.querySelector("i");

    if (!input || !icon) return;

    if (input.type === "password") {
      input.type = "text";
      icon.classList.replace("fa-eye", "fa-eye-slash");
    } else {
      input.type = "password";
      icon.classList.replace("fa-eye-slash", "fa-eye");
    }
  });
});

const form = document.getElementById("registerForm");
const submitBtn = document.getElementById("submitBtn");

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();

    const fullNameInput = document.getElementById("full_name");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");

    if (!fullNameInput || !emailInput || !passwordInput) {
      toast("Faltan campos del formulario.", "error");
      return;
    }

    const full_name = fullNameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let valid = true;

    if (full_name.length < 3) {
      showFieldError("full_name", "Escribe tu nombre completo.");
      valid = false;
    }

    if (!isEmail(email)) {
      showFieldError("email", "Ingresa un correo válido.");
      valid = false;
    }

    if (password.length < 6) {
      showFieldError("password", "La contraseña debe tener al menos 6 caracteres.");
      valid = false;
    }

    if (!valid) return;

    const payload = {
      full_name: full_name,
      email: email,
      password: password,
      role: "client",
    };

    setLoading(submitBtn, true, "Creando...");

    try {
      await api.auth.register(payload);

      toast("Cuenta creada correctamente. Ahora inicia sesión.", "success");

      setTimeout(() => {
        window.location.href = "login.html";
      }, 900);
    } catch (error) {
      toast(error.message, "error");
      setLoading(submitBtn, false);
    }
  });
}

/* ---------- Helpers locales ---------- */

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function showFieldError(field, message) {
  const input = document.getElementById(field);
  const errorEl = document.getElementById(field + "Error");

  if (input) {
    input.classList.add("input--error");
  }

  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.add("field-error--show");
  }
}

function clearErrors() {
  document.querySelectorAll(".input--error").forEach((input) => {
    input.classList.remove("input--error");
  });

  document.querySelectorAll(".field-error--show").forEach((error) => {
    error.classList.remove("field-error--show");
    error.textContent = "";
  });
}

function setLoading(btn, loading, text) {
  if (!btn) return;

  if (loading) {
    btn.dataset.original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> ${text || "Cargando..."}`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.original;
  }
}