/**
 * auth.js
 * Manejo de sesión del lado del cliente: guardas de ruta, logout,
 * notificaciones (toasts) y utilidades compartidas por todas las páginas.
 */

/* ------------------------------------------------------------------ */
/* Guardas de ruta                                                     */
/* ------------------------------------------------------------------ */

/**
 * Protege páginas privadas. Si no hay token, redirige al login.
 * Llamar al inicio de cada página privada.
 */
function authGuard() {
  const token = getToken();
  if (!token) {
    window.location.href = resolvePath("login.html");
    return false;
  }
  return true;
}

/**
 * Evita que un usuario ya logueado vea login/register.
 * Llamar en páginas públicas de autenticación.
 */
function guestGuard() {
  if (getToken()) {
    window.location.href = resolvePath("dashboard.html");
  }
}

/**
 * Restringe una página a ciertos roles. Si el rol no coincide,
 * envía al dashboard con un aviso.
 */
function requireRole(...roles) {
  const user = getUser();
  const userRole = (user?.role || "").toLowerCase();
  const allowedRoles = roles.map((role) => role.toLowerCase());

  if (!user || !allowedRoles.includes(userRole)) {
    toast("No tienes acceso a esta sección.", "error");
    setTimeout(() => (window.location.href = resolvePath("dashboard.html")), 1200);
    return false;
  }

  return true;
}

/**
 * Cierra la sesión: borra token y datos, regresa al login.
 */
function logout() {
  clearSession();
  window.location.href = resolvePath("login.html");
}

/* ------------------------------------------------------------------ */
/* Resolución de rutas                                                 */
/* Las páginas dentro de /pages necesitan subir un nivel ("../").      */
/* ------------------------------------------------------------------ */

function resolvePath(file) {
  const inPages = window.location.pathname.includes("/pages/");
  return inPages ? `../${file}` : file;
}

/* ------------------------------------------------------------------ */
/* Toasts (notificaciones flotantes)                                   */
/* ------------------------------------------------------------------ */

function ensureToastContainer() {
  let c = document.getElementById("toast-container");
  if (!c) {
    c = document.createElement("div");
    c.id = "toast-container";
    c.className = "toast-container";
    document.body.appendChild(c);
  }
  return c;
}

/**
 * Muestra una notificación.
 * @param {string} message
 * @param {"success"|"error"|"info"} type
 */
function toast(message, type = "info") {
  const container = ensureToastContainer();
  const el = document.createElement("div");
  el.className = `toast toast--${type}`;

  const icons = { success: "fa-circle-check", error: "fa-circle-exclamation", info: "fa-circle-info" };
  el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span>${escapeHtml(message)}</span>`;

  container.appendChild(el);
  // Forzar reflow para activar la transición de entrada.
  requestAnimationFrame(() => el.classList.add("toast--visible"));

  setTimeout(() => {
    el.classList.remove("toast--visible");
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

/* ------------------------------------------------------------------ */
/* Utilidades varias                                                   */
/* ------------------------------------------------------------------ */

/** Escapa texto para evitar inyección de HTML al renderizar datos. */
function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Formatea un precio en pesos dominicanos. */
function formatMoney(value) {
  const n = Number(value || 0);
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(n);
}

/** Formatea una fecha ISO (YYYY-MM-DD) a un formato legible. */
function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value + "T00:00:00");
  if (isNaN(d)) return value;
  return d.toLocaleDateString("es-DO", { day: "2-digit", month: "short", year: "numeric" });
}

/** Recorta segundos de una hora "HH:MM:SS" -> "HH:MM". */
function formatTime(value) {
  if (!value) return "—";
  return value.slice(0, 5);
}

/** Nombres de los días según la convención del backend (0 = domingo). */
const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/* ------------------------------------------------------------------ */
/* Layout: sidebar, navbar y datos de usuario                          */
/* Se inyecta en cada página privada que tenga el contenedor #app.     */
/* ------------------------------------------------------------------ */

/**
 * Construye el chrome de la app (sidebar + topbar) alrededor del
 * contenido de la página. La página marca el ítem activo con data-page.
 */
function mountLayout(activePage) {
  const user = getUser() || { full_name: "Usuario", role: "client", email: "" };
user.role = (user.role || "client").toLowerCase();

  // Definición del menú. Algunos ítems sólo aparecen para admin.
  const nav = [
    {
      id: "dashboard",
      label: "Panel",
      icon: "fa-gauge-high",
      href: "dashboard.html",
      roles: ["admin", "client", "employee"],
    },
    {
      id: "reservations",
      label: "Reservas",
      icon: "fa-calendar-check",
      href: "pages/reservations.html",
      roles: ["admin", "client", "employee"],
    },
    {
      id: "services",
      label: "Servicios",
      icon: "fa-scissors",
      href: "pages/services.html",
      roles: ["admin"],
    },
    {
      id: "employees",
      label: "Empleados",
      icon: "fa-users",
      href: "pages/employees.html",
      roles: ["admin"],
    },
    {
      id: "users",
      label: "Usuarios",
      icon: "fa-user-group",
      href: "pages/users.html",
      roles: ["admin"],
    },
    {
      id: "availability",
      label: "Disponibilidad",
      icon: "fa-clock",
      href: "pages/availability.html",
      roles: ["admin"],
    },
    {
      id: "reports",
      label: "Reportes",
      icon: "fa-chart-column",
      href: "pages/reports.html",
      roles: ["admin"],
    },
    {
      id: "profile",
      label: "Mi perfil",
      icon: "fa-user-gear",
      href: "pages/profile.html",
      roles: ["admin", "client", "employee"],
    },
  ];

  const items = nav
    .filter((item) => item.roles.includes(user.role))
    .map((item) => {
      const href = resolvePath(item.href);
      const active = item.id === activePage ? "nav-link--active" : "";
      return `
        <a class="nav-link ${active}" href="${href}" data-tooltip="${item.label}">
          <i class="fa-solid ${item.icon}"></i>
          <span class="nav-link__label">${item.label}</span>
        </a>`;
    })
    .join("");

  const initials = (user.full_name || "U")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const layout = `
    <aside class="sidebar" id="sidebar">
      <div class="sidebar__brand hair-shelter-sidebar-brand">
  <img
    class="hair-shelter-sidebar-brand__logo"
    src="${resolvePath("assets/images/hair-shelter-isotipo.png")}"
    alt="Hair Shelter"
  />

  <div class="hair-shelter-sidebar-brand__text">
    <span>Hair Shelter</span>
    <small>Powered by ReservaFlow</small>
  </div>
</div>
      <nav class="sidebar__nav">${items}</nav>
      <button class="sidebar__collapse" id="sidebarCollapse" title="Colapsar menú">
        <i class="fa-solid fa-angles-left"></i>
      </button>
    </aside>

    <div class="main">
      <header class="topbar">
        <button class="topbar__menu" id="sidebarToggle" aria-label="Abrir menú">
          <i class="fa-solid fa-bars"></i>
        </button>
        <div class="topbar__title" id="pageTitle"></div>
        <div class="topbar__user" id="userMenuTrigger">
          <div class="avatar">${initials}</div>
          <div class="topbar__user-info">
            <span class="topbar__user-name">${escapeHtml(user.full_name)}</span>
            <span class="badge badge--role">${escapeHtml(user.role)}</span>
          </div>
          <i class="fa-solid fa-chevron-down"></i>
          <div class="user-menu" id="userMenu">
            <a href="${resolvePath("pages/profile.html")}"><i class="fa-solid fa-user-gear"></i> Mi perfil</a>
            <button id="logoutBtn"><i class="fa-solid fa-right-from-bracket"></i> Cerrar sesión</button>
          </div>
        </div>
      </header>
      <main class="content" id="content"></main>
    </div>
    <div class="sidebar-backdrop" id="sidebarBackdrop"></div>
  `;

  const app = document.getElementById("app");

if (!app) {
  console.error("No se encontró el contenedor #app en esta página.");
  return;
}

// El contenido original de la página se guarda y se reinyecta dentro de #content.
const pageContent = app.innerHTML;
app.innerHTML = layout;
document.getElementById("content").innerHTML = pageContent;

  wireLayoutEvents();
}

function wireLayoutEvents() {
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebarBackdrop");

  // Colapsar/expandir en escritorio.
  document.getElementById("sidebarCollapse")?.addEventListener("click", () => {
    sidebar.classList.toggle("sidebar--collapsed");
  });

  // Abrir/cerrar en móvil.
  document.getElementById("sidebarToggle")?.addEventListener("click", () => {
    sidebar.classList.toggle("sidebar--open");
    backdrop.classList.toggle("sidebar-backdrop--visible");
  });
  backdrop?.addEventListener("click", () => {
    sidebar.classList.remove("sidebar--open");
    backdrop.classList.remove("sidebar-backdrop--visible");
  });

  // Menú de usuario.
  const trigger = document.getElementById("userMenuTrigger");
  const menu = document.getElementById("userMenu");
  trigger?.addEventListener("click", (e) => {
    // Evita que el clic en el enlace interno cierre antes de navegar.
    if (e.target.closest("a") || e.target.closest("button#logoutBtn")) return;
    menu.classList.toggle("user-menu--open");
  });
  document.addEventListener("click", (e) => {
    if (!trigger?.contains(e.target)) menu?.classList.remove("user-menu--open");
  });

  document.getElementById("logoutBtn")?.addEventListener("click", logout);
}

/** Fija el título mostrado en la barra superior. */
function setPageTitle(title) {
  const el = document.getElementById("pageTitle");
  if (el) el.textContent = title;
  document.title = `${title} · ReservaFlow`;
}

/* ------------------------------------------------------------------ */
/* Modal genérico reutilizable                                         */
/* ------------------------------------------------------------------ */

/**
 * Abre un modal con título y contenido HTML. Devuelve el nodo para
 * que la página enganche sus eventos internos.
 */
function openModal({ title, bodyHtml, footerHtml }) {
  closeModal(); // sólo un modal a la vez
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.id = "modal-overlay";
  overlay.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal__header">
        <h3>${escapeHtml(title)}</h3>
        <button class="modal__close" id="modalClose" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="modal__body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal__footer">${footerHtml}</div>` : ""}
    </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add("modal-overlay--visible"));

  document.getElementById("modalClose").addEventListener("click", closeModal);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });
  document.addEventListener("keydown", escClose);
  return overlay;
}

function escClose(e) {
  if (e.key === "Escape") closeModal();
}

function closeModal() {
  const overlay = document.getElementById("modal-overlay");
  if (!overlay) return;
  overlay.classList.remove("modal-overlay--visible");
  document.removeEventListener("keydown", escClose);
  setTimeout(() => overlay.remove(), 200);
}

/**
 * Diálogo de confirmación (para eliminar/cancelar). Devuelve una promesa
 * que resuelve true si el usuario confirma.
 */
function confirmDialog({ title = "Confirmar", message, confirmText = "Confirmar", danger = true }) {
  return new Promise((resolve) => {
    openModal({
      title,
      bodyHtml: `<p class="confirm-text">${escapeHtml(message)}</p>`,
      footerHtml: `
        <button class="btn btn--ghost" id="confirmCancel">Cancelar</button>
        <button class="btn ${danger ? "btn--danger" : "btn--primary"}" id="confirmOk">${escapeHtml(confirmText)}</button>`,
    });
    document.getElementById("confirmCancel").addEventListener("click", () => {
      closeModal();
      resolve(false);
    });
    document.getElementById("confirmOk").addEventListener("click", () => {
      closeModal();
      resolve(true);
    });
  });
}

/** Muestra un badge de estado coloreado para reservas. */
function statusBadge(status) {
  const map = {
    pending: {
      label: "Pendiente",
      cls: "badge--warning",
    },
    confirmed: {
      label: "Confirmada",
      cls: "badge--success",
    },
    completed: {
      label: "Completada",
      cls: "badge--success",
    },
    cancelled: {
      label: "Cancelada",
      cls: "badge--danger",
    },
    no_show: {
      label: "No asistió",
      cls: "badge--danger",
    },
  };

  const item = map[status] || {
    label: status,
    cls: "",
  };

  return `
    <span class="badge ${item.cls}">
      ${item.label}
    </span>
  `;
}
