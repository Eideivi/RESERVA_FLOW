/**
 * dashboard.js — Panel principal con métricas y reservas recientes.
 */

if (authGuard()) {
  mountLayout("dashboard");
  setPageTitle("Panel");
  initDashboard();
}

async function initDashboard() {
  const user = getUser() || {};
  const role = (user.role || "client").toLowerCase();
  const isAdmin = role === "admin";

  // Saludo personalizado.
  const greeting = document.getElementById("greeting");

  if (greeting) {
    const firstName = (user.full_name || "Usuario").split(" ")[0] || "Usuario";
    greeting.textContent = `Hola, ${firstName} 👋`;
  }

  renderQuickActions(role);

  // Cargar métricas y reservas recientes.
  await Promise.all([
    loadStats(isAdmin),
    loadRecent()
  ]);
}

async function loadStats(isAdmin) {
  const grid = document.getElementById("statsGrid");

  if (!grid) {
    console.error("No se encontró el contenedor #statsGrid.");
    return;
  }

  try {
    const reservationsPromise = api.reservations.list().catch(() => []);
    const servicesPromise = isAdmin ? api.services.list().catch(() => []) : Promise.resolve([]);
    const employeesPromise = isAdmin ? api.employees.list().catch(() => []) : Promise.resolve([]);

    const [reservations, services, employees] = await Promise.all([
      reservationsPromise,
      servicesPromise,
      employeesPromise,
    ]);

    const reservationsList = asArray(reservations);
    const servicesList = asArray(services);
    const employeesList = asArray(employees);

    const pending = reservationsList.filter((reservation) => reservation.status === "pending").length;

    const cards = [
      {
        icon: "fa-calendar-check",
        color: "blue",
        value: reservationsList.length,
        label: "Reservas totales",
      },
      {
        icon: "fa-hourglass-half",
        color: "amber",
        value: pending,
        label: "Reservas pendientes",
      },
    ];

    if (isAdmin) {
      cards.push({
        icon: "fa-users",
        color: "violet",
        value: employeesList.length,
        label: "Empleados",
      });

      cards.push({
        icon: "fa-scissors",
        color: "green",
        value: servicesList.length,
        label: "Servicios activos",
      });
    }

    grid.innerHTML = cards
      .map(
        (card) => `
        <div class="stat-card">
          <div class="stat-card__icon stat-card__icon--${card.color}">
            <i class="fa-solid ${card.icon}"></i>
          </div>
          <div>
            <div class="stat-card__value">${card.value}</div>
            <div class="stat-card__label">${card.label}</div>
          </div>
        </div>
      `
      )
      .join("");
  } catch (error) {
    grid.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <h4>No se pudieron cargar las métricas</h4>
        <p>${escapeHtml(error.message)}</p>
      </div>
    `;
  }
}

async function loadRecent() {
  const body = document.getElementById("recentBody");

  if (!body) {
    console.error("No se encontró el contenedor #recentBody.");
    return;
  }

  try {
    const data = await api.reservations.list();

    const list = asArray(data)
      .slice()
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .slice(0, 6);

    if (list.length === 0) {
      body.innerHTML = `
        <tr>
          <td colspan="4">
            <div class="empty-state">
              <i class="fa-regular fa-calendar"></i>
              <h4>Sin reservas aún</h4>
              <p>Las reservas recientes aparecerán aquí.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    body.innerHTML = list
      .map(
        (reservation) => `
        <tr>
          <td class="cell-strong">
            ${escapeHtml(reservation.client_name || reservation.client || "—")}
          </td>
          <td>
            ${escapeHtml(reservation.service_name || reservation.service || "—")}
          </td>
          <td>
            ${formatDate(reservation.reservation_date)}
          </td>
          <td>
            ${statusBadge(reservation.status)}
          </td>
        </tr>
      `
      )
      .join("");
  } catch (error) {
    body.innerHTML = `
      <tr>
        <td colspan="4">
          <div class="empty-state">
            <i class="fa-solid fa-triangle-exclamation"></i>
            <h4>No se pudieron cargar las reservas</h4>
            <p>${escapeHtml(error.message)}</p>
          </div>
        </td>
      </tr>
    `;
  }
}

function renderQuickActions(role) {
  const box = document.getElementById("quickActions");

  if (!box) {
    console.error("No se encontró el contenedor #quickActions.");
    return;
  }

  const actions = [
    {
      label: "Crear reserva",
      icon: "fa-calendar-plus",
      href: "pages/reservations.html",
      roles: ["admin", "client"],
    },
    {
      label: "Gestionar servicios",
      icon: "fa-scissors",
      href: "pages/services.html",
      roles: ["admin"],
    },
    {
      label: "Gestionar empleados",
      icon: "fa-users",
      href: "pages/employees.html",
      roles: ["admin"],
    },
    {
      label: "Ver disponibilidad",
      icon: "fa-clock",
      href: "pages/availability.html",
      roles: ["admin"],
    },
    {
      label: "Ver reportes",
      icon: "fa-chart-column",
      href: "pages/reports.html",
      roles: ["admin"],
    },
    {
      label: "Editar mi perfil",
      icon: "fa-user-gear",
      href: "pages/profile.html",
      roles: ["admin", "client", "employee"],
    },
  ].filter((action) => action.roles.includes(role));

  if (actions.length === 0) {
    box.innerHTML = `
      <p>No tienes acciones disponibles para tu rol.</p>
    `;
    return;
  }

  box.innerHTML = actions
    .map(
      (action) => `
      <a class="btn btn--ghost" style="justify-content:flex-start" href="${action.href}">
        <i class="fa-solid ${action.icon}"></i> ${action.label}
      </a>
    `
    )
    .join("");
}

/**
 * Normaliza respuestas del backend.
 * Aunque api.js ya devuelve arrays, se deja esta función como respaldo.
 */
function asArray(data) {
  if (Array.isArray(data)) return data;
  if (!data) return [];

  return (
    data.items ||
    data.results ||
    data.data ||
    data.reservations ||
    data.services ||
    data.employees ||
    data.availabilities ||
    []
  );
}