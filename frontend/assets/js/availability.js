/**
 * availability.js — Disponibilidad semanal de empleados (vista calendario).
 * Convención de días del backend: 0 = domingo ... 6 = sábado.
 */

if (authGuard()) {
  mountLayout("availability");
  setPageTitle("Disponibilidad");

  if (requireRole("admin")) {
    initAvailability();
  }
}

let _avail = [];
let _employees = [];

async function initAvailability() {
  const newBtn = document.getElementById("newBtn");
  const employeeFilter = document.getElementById("employeeFilter");

  if (newBtn) {
    newBtn.addEventListener("click", () => openAvailModal());
  }

  if (employeeFilter) {
    employeeFilter.addEventListener("change", renderWeek);
  }

  await loadEmployeesForFilter();
  await loadAvailability();
}

async function loadEmployeesForFilter() {
  const select = document.getElementById("employeeFilter");

  if (!select) {
    console.error("No se encontró el selector #employeeFilter.");
    return;
  }

  try {
    const data = await api.employees.list();

    _employees = asArray(data).filter((employee) => employee.active !== false);

    _employees.forEach((employee) => {
      const option = document.createElement("option");
      option.value = employee.id;
      option.textContent = employee.full_name;
      select.appendChild(option);
    });
  } catch (error) {
    toast("No se pudieron cargar empleados: " + error.message, "error");
  }
}

async function loadAvailability() {
  const grid = document.getElementById("weekGrid");

  if (!grid) {
    console.error("No se encontró el contenedor #weekGrid.");
    return;
  }

  try {
    const data = await api.availability.list();

    _avail = asArray(data);

    renderWeek();
  } catch (error) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <h4>Error al cargar</h4>
        <p>${escapeHtml(error.message)}</p>
      </div>
    `;
  }
}

function employeeName(id) {
  const employee = _employees.find(
    (item) => String(item.id) === String(id)
  );

  return employee ? employee.full_name : `Empleado #${id}`;
}

function renderWeek() {
  const grid = document.getElementById("weekGrid");
  const employeeFilter = document.getElementById("employeeFilter");

  if (!grid) {
    console.error("No se encontró el contenedor #weekGrid.");
    return;
  }

  const filterId = employeeFilter ? employeeFilter.value : "";

  // Orden visual: lunes -> domingo.
  // Backend: 0 = domingo, 1 = lunes, ..., 6 = sábado.
  const order = [1, 2, 3, 4, 5, 6, 0];

  const list = _avail.filter((availability) => {
    if (availability.active === false) return false;

    if (filterId) {
      return String(availability.employee_id) === String(filterId);
    }

    return true;
  });

  grid.innerHTML = order
    .map((day) => {
      const slots = list
        .filter((availability) => Number(availability.day_of_week) === day)
        .sort((a, b) =>
          (a.start_time || "").localeCompare(b.start_time || "")
        )
        .map(
          (availability) => `
            <div class="slot">
              <button 
                class="slot__del" 
                title="Desactivar horario" 
                data-del="${availability.id}"
              >
                <i class="fa-solid fa-xmark"></i>
              </button>

              <div class="slot__time">
                ${formatTime(availability.start_time)} – ${formatTime(availability.end_time)}
              </div>

              <div class="slot__name">
                ${escapeHtml(employeeName(availability.employee_id))}
              </div>
            </div>
          `
        )
        .join("");

      return `
        <div class="week-day">
          <h4>${DAY_NAMES[day]}</h4>
          ${
            slots ||
            '<p class="text-muted" style="font-size:12px;text-align:center">Sin horarios</p>'
          }
        </div>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-del]").forEach((button) => {
    button.addEventListener("click", () => {
      removeAvail(button.dataset.del);
    });
  });
}

function openAvailModal() {
  if (_employees.length === 0) {
    toast("Primero registra al menos un empleado activo.", "error");
    return;
  }

  const empOptions = _employees
    .filter((employee) => employee.active !== false)
    .map(
      (employee) => `
        <option value="${employee.id}">
          ${escapeHtml(employee.full_name)}
        </option>
      `
    )
    .join("");

  const dayOptions = [1, 2, 3, 4, 5, 6, 0]
    .map(
      (day) => `
        <option value="${day}">
          ${DAY_NAMES[day]}
        </option>
      `
    )
    .join("");

  openModal({
    title: "Agregar horario",
    bodyHtml: `
      <form id="availForm">
        <div class="field">
          <label for="a_emp">Empleado</label>
          <select class="select" id="a_emp">
            ${empOptions}
          </select>
        </div>

        <div class="field">
          <label for="a_day">Día de la semana</label>
          <select class="select" id="a_day">
            ${dayOptions}
          </select>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="a_start">Hora de inicio</label>
            <input class="input" type="time" id="a_start" value="09:00" />
          </div>

          <div class="field">
            <label for="a_end">Hora de fin</label>
            <input class="input" type="time" id="a_end" value="17:00" />
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button class="btn btn--ghost" id="cancelBtn">Cancelar</button>
      <button class="btn btn--primary" id="saveBtn">Guardar horario</button>
    `,
  });

  document.getElementById("cancelBtn").addEventListener("click", closeModal);

  document.getElementById("saveBtn").addEventListener("click", async () => {
    const payload = {
      employee_id: parseInt(document.getElementById("a_emp").value, 10),
      day_of_week: parseInt(document.getElementById("a_day").value, 10),
      start_time: document.getElementById("a_start").value,
      end_time: document.getElementById("a_end").value,
    };

    if (!payload.employee_id) {
      toast("Debes seleccionar un empleado.", "error");
      return;
    }

    if (Number.isNaN(payload.day_of_week)) {
      toast("Debes seleccionar un día válido.", "error");
      return;
    }

    if (!payload.start_time || !payload.end_time) {
      toast("Debes indicar hora de inicio y hora de fin.", "error");
      return;
    }

    if (payload.start_time >= payload.end_time) {
      toast("La hora de inicio debe ser menor que la hora de fin.", "error");
      return;
    }

    const btn = document.getElementById("saveBtn");

    btnLoading(btn, true);

    try {
      await api.availability.create(payload);

      toast("Horario agregado correctamente.", "success");

      closeModal();

      await loadAvailability();
    } catch (error) {
      toast(error.message, "error");
      btnLoading(btn, false);
    }
  });
}

async function removeAvail(id) {
  const ok = await confirmDialog({
    title: "Desactivar horario",
    message: "El horario se marcará como inactivo. ¿Deseas continuar?",
    confirmText: "Desactivar",
  });

  if (!ok) return;

  try {
    await api.availability.remove(id);

    toast("Horario desactivado correctamente.", "success");

    await loadAvailability();
  } catch (error) {
    toast(error.message, "error");
  }
}

/* ---------- Helpers compartidos ---------- */

function asArray(data) {
  if (Array.isArray(data)) return data;
  if (!data) return [];

  return (
    data.items ||
    data.results ||
    data.data ||
    data.availabilities ||
    []
  );
}

function btnLoading(btn, loading) {
  if (loading) {
    btn.dataset.original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.original;
  }
}