/**
 * profile.js — Ver y actualizar el perfil del usuario autenticado.
 */

if (authGuard()) {
  mountLayout("profile");
  setPageTitle("Mi perfil");
  initProfile();
}

async function initProfile() {
  const form = document.getElementById("profileForm");

  if (!form) {
    console.error("No se encontró el formulario #profileForm.");
    return;
  }

  try {
    const res = await api.auth.me();
    const user = res.user || res;

    saveUser(user);
    fillProfile(user);
  } catch (error) {
    const cachedUser = getUser();

    if (cachedUser) {
      fillProfile(cachedUser);
    }

    toast("No se pudo refrescar el perfil: " + error.message, "error");
  }

  form.addEventListener("submit", saveProfile);
}

function fillProfile(user) {
  const nameInput = document.getElementById("p_name");
  const emailInput = document.getElementById("p_email");
  const profileName = document.getElementById("profileName");
  const profileRole = document.getElementById("profileRole");
  const profileAvatar = document.getElementById("profileAvatar");

  if (nameInput) {
    nameInput.value = user.full_name || "";
  }

  if (emailInput) {
    emailInput.value = user.email || "";
  }

  if (profileName) {
    profileName.textContent = user.full_name || "Usuario";
  }

  if (profileRole) {
    profileRole.textContent = user.role || "—";
  }

  if (profileAvatar) {
    const initials = (user.full_name || "U")
      .split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

    profileAvatar.textContent = initials;
  }
}

async function saveProfile(event) {
  event.preventDefault();

  const nameInput = document.getElementById("p_name");
  const emailInput = document.getElementById("p_email");
  const passwordInput = document.getElementById("p_password");
  const saveBtn = document.getElementById("saveBtn");

  if (!nameInput || !emailInput || !passwordInput) {
    toast("Faltan campos del formulario.", "error");
    return;
  }

  const full_name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (full_name.length < 3) {
    toast("Escribe tu nombre completo.", "error");
    return;
  }

  if (!isValidEmail(email)) {
    toast("Correo no válido.", "error");
    return;
  }

  if (password && password.length < 6) {
    toast("La contraseña debe tener al menos 6 caracteres.", "error");
    return;
  }

  const payload = {
    full_name: full_name,
    email: email,
  };

  if (password) {
    payload.password = password;
  }

  btnLoading(saveBtn, true, "Guardando...");

  try {
    const res = await api.auth.updateMe(payload);
    const updatedUser = res.user || res;

    // Conserva datos previos como id y role si el backend no los devuelve.
    const mergedUser = {
      ...getUser(),
      ...updatedUser,
    };

    saveUser(mergedUser);
    fillProfile(mergedUser);

    passwordInput.value = "";

    toast("Perfil actualizado correctamente.", "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    btnLoading(saveBtn, false);
  }
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function btnLoading(btn, loading, text) {
  if (!btn) return;

  if (loading) {
    btn.dataset.original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> ${text || ""}`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.original;
  }
}