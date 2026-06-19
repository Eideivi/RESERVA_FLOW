/**
 * reports.js — Reportes con Chart.js calculados a partir de las reservas.
 * Si el backend no expone un endpoint de reportes, agregamos en el cliente.
 */
if (authGuard()) {
  mountLayout("reports");
  setPageTitle("Reportes");
  if (requireRole("admin")) initReports();
}

// Paleta coherente con la marca.
const BLUE = "#2563eb";
const BLUE_DARK = "#1e3a8a";
const C_SUCCESS = "#16a34a";
const C_WARNING = "#d97706";
const C_DANGER = "#dc2626";

async function initReports() {
  let reservations = [];
  try {
    reservations = asArray(await api.reservations.list());
  } catch (err) {
    toast("No se pudieron cargar las reservas: " + err.message, "error");
  }

  renderStats(reservations);
  renderMonthChart(reservations);
  renderStatusChart(reservations);
  renderServiceChart(reservations);
}

function renderStats(resv) {
  const total = resv.length;
  const confirmed = resv.filter((r) => r.status === "confirmed").length;
  const pending = resv.filter((r) => r.status === "pending").length;
  const cancelled = resv.filter((r) => r.status === "cancelled").length;

  const cards = [
    { icon: "fa-calendar-check", color: "blue", value: total, label: "Total de reservas" },
    { icon: "fa-circle-check", color: "green", value: confirmed, label: "Confirmadas" },
    { icon: "fa-hourglass-half", color: "amber", value: pending, label: "Pendientes" },
    { icon: "fa-ban", color: "violet", value: cancelled, label: "Canceladas" },
  ];
  document.getElementById("reportStats").innerHTML = cards
    .map(
      (c) => `
      <div class="stat-card">
        <div class="stat-card__icon stat-card__icon--${c.color}"><i class="fa-solid ${c.icon}"></i></div>
        <div><div class="stat-card__value">${c.value}</div><div class="stat-card__label">${c.label}</div></div>
      </div>`
    )
    .join("");
}

function renderMonthChart(resv) {
  // Agrupar por mes (YYYY-MM) de los últimos 6 meses.
  const labels = [];
  const map = {};
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    labels.push(d.toLocaleDateString("es-DO", { month: "short", year: "2-digit" }));
    map[key] = 0;
  }
  resv.forEach((r) => {
    const key = (r.reservation_date || "").slice(0, 7);
    if (key in map) map[key]++;
  });

  new Chart(document.getElementById("byMonth"), {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Reservas", data: Object.values(map), backgroundColor: BLUE, borderRadius: 6, maxBarThickness: 46 }],
    },
    options: baseOptions({ legend: false }),
  });
}

function renderStatusChart(resv) {
  const counts = {
    Confirmadas: resv.filter((r) => r.status === "confirmed").length,
    Pendientes: resv.filter((r) => r.status === "pending").length,
    Canceladas: resv.filter((r) => r.status === "cancelled").length,
  };
  new Chart(document.getElementById("byStatus"), {
    type: "doughnut",
    data: {
      labels: Object.keys(counts),
      datasets: [{ data: Object.values(counts), backgroundColor: [C_SUCCESS, C_WARNING, C_DANGER], borderWidth: 0 }],
    },
    options: {
      responsive: true,
      cutout: "62%",
      plugins: { legend: { position: "bottom", labels: { padding: 16, font: { family: "Inter" } } } },
    },
  });
}

function renderServiceChart(resv) {
  // Contar por nombre de servicio.
  const counts = {};
  resv.forEach((r) => {
    const name = r.service_name || r.service || `Servicio ${r.service_id || "?"}`;
    counts[name] = (counts[name] || 0) + 1;
  });
  // Top 6.
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);

  new Chart(document.getElementById("byService"), {
    type: "bar",
    data: {
      labels: sorted.map((s) => s[0]),
      datasets: [{ label: "Solicitudes", data: sorted.map((s) => s[1]), backgroundColor: BLUE_DARK, borderRadius: 6, maxBarThickness: 30 }],
    },
    options: { ...baseOptions({ legend: false }), indexAxis: "y" },
  });
}

function baseOptions({ legend }) {
  return {
    responsive: true,
    plugins: { legend: { display: legend } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { family: "Inter" } } },
      y: { beginAtZero: true, ticks: { precision: 0, font: { family: "Inter" } }, grid: { color: "#eef2f7" } },
    },
  };
}

function asArray(data) {
  if (Array.isArray(data)) return data;
  if (!data) return [];
  return data.items || data.results || data.data || [];
}
