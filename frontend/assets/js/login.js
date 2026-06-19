/**
 * login.js — Lógica de la página de inicio de sesión.
 */
guestGuard(); // si ya hay sesión, redirige al panel

// Mostrar/ocultar contraseña.
document.querySelectorAll(".toggle-pass").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    const icon = btn.querySelector("i");
    if (input.type === "password") {
      input.type = "text";
      icon.classList.replace("fa-eye", "fa-eye-slash");
    } else {
      input.type = "password";
      icon.classList.replace("fa-eye-slash", "fa-eye");
    }
  });
});

const form = document.getElementById("loginForm");
const submitBtn = document.getElementById("submitBtn");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearErrors();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  // Validación visual.
  let valid = true;
  if (!isEmail(email)) {
    showFieldError("email", "Ingresa un correo válido.");
    valid = false;
  }
  if (password.length < 1) {
    showFieldError("password", "Ingresa tu contraseña.");
    valid = false;
  }
  if (!valid) return;

  setLoading(submitBtn, true, "Entrando...");
  try {
    const res = await api.auth.login({ email, password });
    // El backend devuelve access_token.
    const token = res.access_token || res.token;
    if (!token) throw new ApiError(500, "Respuesta inesperada del servidor.");
    setToken(token);

    // Cargar datos del usuario para el panel.
    try {
      const me = await api.auth.me();
      saveUser(me.user || me);
    } catch {
      // Si /me falla, seguimos: el panel lo reintentará.
    }

    toast("¡Bienvenido de nuevo!", "success");
    setTimeout(() => (window.location.href = "dashboard.html"), 500);
  } catch (err) {
    toast(err.message, "error");
    setLoading(submitBtn, false);
  }
});

/* ---------- Helpers locales ---------- */
function isEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
function showFieldError(field, msg) {
  const input = document.getElementById(field);
  const errorEl = document.getElementById(field + "Error");
  input.classList.add("input--error");
  errorEl.textContent = msg;
  errorEl.classList.add("field-error--show");
}
function clearErrors() {
  document.querySelectorAll(".input--error").forEach((i) => i.classList.remove("input--error"));
  document.querySelectorAll(".field-error--show").forEach((e) => e.classList.remove("field-error--show"));
}
function setLoading(btn, loading, text) {
  if (loading) {
    btn.dataset.original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> ${text || "Cargando..."}`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.original;
  }
}
