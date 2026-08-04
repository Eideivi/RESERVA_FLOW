/**
 * users.js
 * Consulta de clientes y empleados para administradores.
 */

let _users = [];
let _searchTimer = null;
let _requestNumber = 0;

if (authGuard() && requireRole("admin")) {
  mountLayout("users");
  setPageTitle("Usuarios");
  initUsers();
}

function initUsers() {
  const searchInput = document.getElementById("search");
  const roleFilter = document.getElementById("roleFilter");

  searchInput?.addEventListener("input", () => {
    clearTimeout(_searchTimer);

    _searchTimer = setTimeout(() => {
      loadUsers();
    }, 350);
  });

  roleFilter?.addEventListener("change", () => {
    loadUsers();
  });

  loadUsers();
}

async function loadUsers() {
  const tableBody = document.getElementById("tableBody");
  const searchInput = document.getElementById("search");
  const roleFilter = document.getElementById("roleFilter");

  if (!tableBody) {
    console.error("No se encontró #tableBody en users.html");
    return;
  }

  const currentRequest = ++_requestNumber;

  const search = searchInput
    ? searchInput.value.trim()
    : "";

  const role = roleFilter
    ? roleFilter.value
    : "";

  tableBody.innerHTML = `
    <tr>
      <td colspan="6">
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
      </td>
    </tr>
  `;

  try {
    const data = await api.users.list(
      search,
      role
    );

    if (currentRequest !== _requestNumber) {
      return;
    }

    _users = Array.isArray(data)
      ? data
      : [];

    renderUsers();
  } catch (error) {
    if (currentRequest !== _requestNumber) {
      return;
    }

    tableBody.innerHTML = errorRow(
      error.message
    );
  }
}

function renderUsers() {
  const tableBody = document.getElementById("tableBody");

  if (!tableBody) {
    return;
  }

  if (_users.length === 0) {
    tableBody.innerHTML = emptyRow();
    return;
  }

  tableBody.innerHTML = _users
    .map((user) => {
      return `
        <tr>
          <td class="cell-strong">
            ${escapeHtml(user.full_name || "—")}
          </td>

          <td>
            ${escapeHtml(user.email || "—")}
          </td>

          <td>
            ${roleBadge(user.role)}
          </td>

          <td>
            ${escapeHtml(user.phone || "—")}
          </td>

          <td>
            ${formatCreatedAt(user.created_at)}
          </td>

          <td>
            ${activeBadge(user.active)}
          </td>
        </tr>
      `;
    })
    .join("");
}

function roleBadge(role) {
  const roles = {
    client: {
      label: "Cliente",
      cls: "badge--success",
    },
    employee: {
      label: "Empleado",
      cls: "badge--warning",
    },
    admin: {
      label: "Administrador",
      cls: "badge--danger",
    },
  };

  const item = roles[role] || {
    label: role || "Desconocido",
    cls: "",
  };

  return `
    <span class="badge ${item.cls}">
      ${escapeHtml(item.label)}
    </span>
  `;
}

function activeBadge(active) {
  if (active === false) {
    return `
      <span class="badge badge--danger">
        Inactivo
      </span>
    `;
  }

  return `
    <span class="badge badge--success">
      Activo
    </span>
  `;
}

function formatCreatedAt(value) {
  if (!value) {
    return "—";
  }

  const datePart = String(value).split("T")[0];

  return formatDate(datePart);
}

function emptyRow() {
  return `
    <tr>
      <td colspan="6">
        <div class="empty-state">
          <i class="fa-solid fa-users-slash"></i>

          <h4>Sin usuarios</h4>

          <p>
            No hay usuarios que coincidan con la búsqueda.
          </p>
        </div>
      </td>
    </tr>
  `;
}

function errorRow(message) {
  return `
    <tr>
      <td colspan="6">
        <div class="empty-state">
          <i class="fa-solid fa-triangle-exclamation"></i>

          <h4>Error al cargar usuarios</h4>

          <p>
            ${escapeHtml(message)}
          </p>
        </div>
      </td>
    </tr>
  `;
}