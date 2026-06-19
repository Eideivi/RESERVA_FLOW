/**
 * services.js — Gestión (CRUD) de servicios. Sólo admin.
 */

if (authGuard()) {
  mountLayout("services");
  setPageTitle("Servicios");

  if (requireRole("admin")) {
    initServices();
  }
}

let _services = [];

function initServices() {
  const newBtn = document.getElementById("newBtn");
  const search = document.getElementById("search");

  if (newBtn) {
    newBtn.addEventListener("click", () => openServiceModal());
  }

  if (search) {
    search.addEventListener("input", (e) => render(e.target.value));
  }

  loadServices();
}

async function loadServices() {
  const body = document.getElementById("tableBody");

  if (!body) {
    console.error("No se encontró el contenedor #tableBody.");
    return;
  }

  try {
    const data = await api.services.list();

    // Si api.js ya devuelve array, esto funciona.
    // Si devuelve { services: [...] }, también funciona.
    _services = asArray(data);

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

  const list = _services.filter((service) =>
    (service.name || "").toLowerCase().includes(term)
  );

  if (list.length === 0) {
    body.innerHTML = emptyRow(
      5,
      "fa-scissors",
      "No hay servicios",
      "Crea tu primer servicio con el botón de arriba."
    );
    return;
  }

  body.innerHTML = list
    .map((service) => {
      const active = service.active !== false;

      return `
        <tr>
          <td>
            <div class="cell-strong">${escapeHtml(service.name)}</div>
            <div class="text-muted" style="font-size:13px">
              ${escapeHtml(service.description || "")}
            </div>
          </td>

          <td>
            ${service.duration_minutes ? service.duration_minutes + " min" : "—"}
          </td>

          <td>
            ${formatMoney(service.price)}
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
              <button class="btn btn--ghost btn--icon" title="Editar" data-edit="${service.id}">
                <i class="fa-solid fa-pen"></i>
              </button>

              <button class="btn btn--ghost btn--icon" title="Desactivar" data-del="${service.id}">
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
      const service = _services.find(
        (item) => String(item.id) === button.dataset.edit
      );

      if (service) {
        openServiceModal(service);
      }
    });
  });

  body.querySelectorAll("[data-del]").forEach((button) => {
    button.addEventListener("click", () => {
      removeService(button.dataset.del);
    });
  });
}

function openServiceModal(service = null) {
  const editing = !!service;

  openModal({
    title: editing ? "Editar servicio" : "Nuevo servicio",
    bodyHtml: `
      <form id="serviceForm">
        <div class="field">
          <label for="s_name">Nombre</label>
          <input 
            class="input" 
            id="s_name" 
            value="${editing ? escapeHtml(service.name) : ""}" 
            placeholder="Ej: Corte de pelo" 
          />
        </div>

        <div class="field">
          <label for="s_desc">Descripción</label>
          <textarea 
            class="textarea" 
            id="s_desc" 
            placeholder="Breve descripción del servicio"
          >${editing ? escapeHtml(service.description || "") : ""}</textarea>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="s_duration">Duración (minutos)</label>
            <input 
              class="input" 
              type="number" 
              id="s_duration" 
              min="1" 
              value="${editing ? service.duration_minutes || "" : "30"}" 
            />
          </div>

          <div class="field">
            <label for="s_price">Precio (DOP)</label>
            <input 
              class="input" 
              type="number" 
              id="s_price" 
              min="0" 
              step="0.01" 
              value="${editing ? service.price || "" : ""}" 
            />
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button class="btn btn--ghost" id="cancelBtn">Cancelar</button>
      <button class="btn btn--primary" id="saveBtn">
        ${editing ? "Guardar cambios" : "Crear servicio"}
      </button>
    `,
  });

  document.getElementById("cancelBtn").addEventListener("click", closeModal);

  document.getElementById("saveBtn").addEventListener("click", async () => {
    const name = document.getElementById("s_name").value.trim();
    const description = document.getElementById("s_desc").value.trim();
    const duration = parseInt(document.getElementById("s_duration").value, 10);
    const price = parseFloat(document.getElementById("s_price").value);

    const payload = {
      name: name,
      description: description,
      duration_minutes: Number.isNaN(duration) ? 0 : duration,
      price: Number.isNaN(price) ? 0 : price,
    };

    if (!payload.name) {
      toast("El nombre es obligatorio.", "error");
      return;
    }

    if (payload.duration_minutes <= 0) {
      toast("La duración debe ser mayor a 0.", "error");
      return;
    }

    if (payload.price < 0) {
      toast("El precio no puede ser negativo.", "error");
      return;
    }

    const btn = document.getElementById("saveBtn");

    btnLoading(btn, true);

    try {
      if (editing) {
        await api.services.update(service.id, payload);
        toast("Servicio actualizado correctamente.", "success");
      } else {
        await api.services.create(payload);
        toast("Servicio creado correctamente.", "success");
      }

      closeModal();
      await loadServices();
    } catch (error) {
      toast(error.message, "error");
      btnLoading(btn, false);
    }
  });
}

async function removeService(id) {
  const ok = await confirmDialog({
    title: "Desactivar servicio",
    message:
      "El servicio se marcará como inactivo y no aparecerá para nuevas reservas. ¿Continuar?",
    confirmText: "Desactivar",
  });

  if (!ok) return;

  try {
    await api.services.remove(id);
    toast("Servicio desactivado correctamente.", "success");
    await loadServices();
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
    data.services ||
    []
  );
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