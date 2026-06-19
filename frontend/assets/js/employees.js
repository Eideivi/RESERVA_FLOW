/**
 * employees.js — Gestión (CRUD) de empleados. Sólo admin.
 */

if (authGuard()) {
  mountLayout("employees");
  setPageTitle("Empleados");

  if (requireRole("admin")) {
    initEmployees();
  }
}

let _employees = [];

function initEmployees() {
  const newBtn = document.getElementById("newBtn");
  const search = document.getElementById("search");

  if (newBtn) {
    newBtn.addEventListener("click", () => openEmployeeModal());
  }

  if (search) {
    search.addEventListener("input", (event) => render(event.target.value));
  }

  loadEmployees();
}

async function loadEmployees() {
  const body = document.getElementById("tableBody");

  if (!body) {
    console.error("No se encontró el contenedor #tableBody.");
    return;
  }

  try {
    const data = await api.employees.list();

    // Si api.js ya devuelve array, funciona.
    // Si devuelve { employees: [...] }, también funciona.
    _employees = asArray(data);

    render("");
  } catch (error) {
    body.innerHTML = errorRow(5, error.message);
  }
}

function render(filter) {
  const body = document.getElementById("tableBody");

  if (!body) {
    console.error("No se encontró el contenedor #tableBody.");
    return;
  }

  const term = (filter || "").toLowerCase();

  const list = _employees.filter((employee) => {
    const name = (employee.full_name || "").toLowerCase();
    const email = (employee.email || "").toLowerCase();
    const phone = (employee.phone || "").toLowerCase();

    return (
      name.includes(term) ||
      email.includes(term) ||
      phone.includes(term)
    );
  });

  if (list.length === 0) {
    body.innerHTML = emptyRow(
      5,
      "fa-users",
      "No hay empleados",
      "Agrega tu primer empleado con el botón de arriba."
    );
    return;
  }

  body.innerHTML = list
    .map((employee) => {
      const active = employee.active !== false;

      const initials = (employee.full_name || "E")
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

      return `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px">
              <span class="avatar" style="width:34px;height:34px;font-size:13px">
                ${escapeHtml(initials)}
              </span>
              <span class="cell-strong">
                ${escapeHtml(employee.full_name)}
              </span>
            </div>
          </td>

          <td>
            ${escapeHtml(employee.email || "—")}
          </td>

          <td>
            ${escapeHtml(employee.phone || "—")}
          </td>

          <td>
            ${
              active
                ? '<span class="badge badge--success">Activo</span>'
                : '<span class="badge badge--muted">Inactivo</span>'
            }
          </td>

          <td>
            <div class="actions">
              <button class="btn btn--ghost btn--icon" title="Editar" data-edit="${employee.id}">
                <i class="fa-solid fa-pen"></i>
              </button>

              <button class="btn btn--ghost btn--icon" title="Desactivar" data-del="${employee.id}">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  body.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      const employee = _employees.find(
        (item) => String(item.id) === button.dataset.edit
      );

      if (employee) {
        openEmployeeModal(employee);
      }
    });
  });

  body.querySelectorAll("[data-del]").forEach((button) => {
    button.addEventListener("click", () => {
      removeEmployee(button.dataset.del);
    });
  });
}

function openEmployeeModal(employee = null) {
  const editing = !!employee;

  openModal({
    title: editing ? "Editar empleado" : "Nuevo empleado",
    bodyHtml: `
      <form id="empForm">
        <div class="field">
          <label for="e_name">Nombre completo</label>
          <input 
            class="input" 
            id="e_name" 
            value="${editing ? escapeHtml(employee.full_name || "") : ""}" 
            placeholder="Ej: Juan Pérez" 
          />
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="e_email">Correo</label>
            <input 
              class="input" 
              type="email" 
              id="e_email" 
              value="${editing ? escapeHtml(employee.email || "") : ""}" 
              placeholder="correo@ejemplo.com" 
            />
          </div>

          <div class="field">
            <label for="e_phone">Teléfono</label>
            <input 
              class="input" 
              id="e_phone" 
              value="${editing ? escapeHtml(employee.phone || "") : ""}" 
              placeholder="809-555-1234" 
            />
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button class="btn btn--ghost" id="cancelBtn">Cancelar</button>
      <button class="btn btn--primary" id="saveBtn">
        ${editing ? "Guardar cambios" : "Crear empleado"}
      </button>
    `,
  });

  document.getElementById("cancelBtn").addEventListener("click", closeModal);

  document.getElementById("saveBtn").addEventListener("click", async () => {
    const fullName = document.getElementById("e_name").value.trim();
    const email = document.getElementById("e_email").value.trim();
    const phone = document.getElementById("e_phone").value.trim();

    const payload = {
      full_name: fullName,
      email: email,
      phone: phone,
    };

    if (!payload.full_name) {
      toast("El nombre es obligatorio.", "error");
      return;
    }

    if (payload.email && !isValidEmail(payload.email)) {
      toast("El correo no es válido.", "error");
      return;
    }

    const btn = document.getElementById("saveBtn");

    btnLoading(btn, true);

    try {
      if (editing) {
        await api.employees.update(employee.id, payload);
        toast("Empleado actualizado correctamente.", "success");
      } else {
        await api.employees.create(payload);
        toast("Empleado creado correctamente.", "success");
      }

      closeModal();
      await loadEmployees();
    } catch (error) {
      toast(error.message, "error");
      btnLoading(btn, false);
    }
  });
}

async function removeEmployee(id) {
  const ok = await confirmDialog({
    title: "Desactivar empleado",
    message: "El empleado se marcará como inactivo. ¿Deseas continuar?",
    confirmText: "Desactivar",
  });

  if (!ok) return;

  try {
    await api.employees.remove(id);
    toast("Empleado desactivado correctamente.", "success");
    await loadEmployees();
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
    data.employees ||
    []
  );
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function emptyRow(cols, icon, title, msg) {
  return `
    <tr>
      <td colspan="${cols}">
        <div class="empty-state">
          <i class="fa-solid ${icon}"></i>
          <h4>${title}</h4>
          <p>${msg}</p>
        </div>
      </td>
    </tr>
  `;
}

function errorRow(cols, msg) {
  return `
    <tr>
      <td colspan="${cols}">
        <div class="empty-state">
          <i class="fa-solid fa-triangle-exclamation"></i>
          <h4>Error al cargar</h4>
          <p>${escapeHtml(msg)}</p>
        </div>
      </td>
    </tr>
  `;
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