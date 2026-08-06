/**
 * reservations.js — Gestión de reservas.
 * - admin: ve todas, puede crear para clientes, confirmar y cancelar.
 * - client: ve sus reservas, crea para sí mismo y cancela las suyas.
 */

let _reservations = [];
let _services = [];
let _employees = [];

const _user = getUser() || {};
const _userRole = (_user.role || "client").toLowerCase();
const _isAdmin = _userRole === "admin";
const _isClient = _userRole === "client";
const _isEmployee = _userRole === "employee";

if (authGuard()) {
  mountLayout("reservations");
  setPageTitle("Reservas");
  initReservations();
}

function initReservations() {
  const newBtn = document.getElementById("newBtn");
  const search = document.getElementById("search");
  const statusFilter = document.getElementById("statusFilter");

  if (newBtn) {
    if (_isEmployee) {
      newBtn.style.display = "none";
    } else {
      newBtn.addEventListener(
        "click",
        openReservationModal
      );
    }
  } else {
    console.warn(
      "No se encontró #newBtn en reservations.html"
    );
  }

  if (search) {
    search.addEventListener("input", render);
  } else {
    console.warn(
      "No se encontró #search en reservations.html"
    );
  }

  if (statusFilter) {
    statusFilter.addEventListener(
      "change",
      render
    );
  } else {
    console.warn(
      "No se encontró #statusFilter en reservations.html"
    );
  }

  loadReservations();
}

async function loadReservations() {
  const body = document.getElementById("tableBody");

  if (!body) {
    console.error(
      "No se encontró #tableBody en reservations.html"
    );
    return;
  }

  try {
    const data = await api.reservations.list();

    _reservations = asArray(data);

    render();
  } catch (error) {
    body.innerHTML = errorRow(
      7,
      error.message
    );
  }
}

function render() {
  const body = document.getElementById("tableBody");
  const search = document.getElementById("search");
  const statusFilter =
    document.getElementById("statusFilter");

  if (!body) {
    console.error(
      "No se encontró #tableBody en reservations.html"
    );
    return;
  }

  const term = search
    ? search.value.toLowerCase()
    : "";

  let status = statusFilter
    ? statusFilter.value
    : "";

  if (
    status === "all" ||
    status === "todos"
  ) {
    status = "";
  }

  let list = _reservations
    .slice()
    .sort((a, b) => {
      const dateA = new Date(
        `${a.reservation_date}T${a.start_time || "00:00"}`
      );

      const dateB = new Date(
        `${b.reservation_date}T${b.start_time || "00:00"}`
      );

      return dateB - dateA;
    });

  if (status) {
    list = list.filter(
      (reservation) =>
        reservation.status === status
    );
  }

  if (term) {
    list = list.filter((reservation) => {
      const clientName = (
        reservation.client_name ||
        reservation.client ||
        ""
      ).toLowerCase();

      const serviceName = (
        reservation.service_name ||
        reservation.service ||
        ""
      ).toLowerCase();

      const employeeName = (
        reservation.employee_name ||
        reservation.employee ||
        ""
      ).toLowerCase();

      return (
        clientName.includes(term) ||
        serviceName.includes(term) ||
        employeeName.includes(term)
      );
    });
  }

  if (list.length === 0) {
    body.innerHTML = emptyRow(
      7,
      "fa-calendar-xmark",
      "Sin reservas",
      "No hay reservas que coincidan con el filtro."
    );

    return;
  }

  body.innerHTML = list
    .map((reservation) => {
      const canConfirm =
  _isAdmin &&
  reservation.status === "pending";

const canComplete =
  _isAdmin &&
  reservation.status === "confirmed";

  const canNoShow =
  _isAdmin &&
  reservation.status === "confirmed";

const isOwner =
  String(reservation.client_id) ===
  String(_user.id);

  const canCancel =
  ![
    "cancelled",
    "completed",
    "no_show",
  ].includes(reservation.status) &&
  (_isAdmin || isOwner);

let actions = "";

      if (canConfirm) {
        actions += `
          <button
            class="btn btn--success btn--sm"
            data-confirm="${reservation.id}"
          >
            <i class="fa-solid fa-check"></i>
            Confirmar
          </button>
        `;
      }
      if (canComplete) {
        actions += `
          <button
            class="btn btn--primary btn--sm"
            data-complete="${reservation.id}"
          >
            <i class="fa-solid fa-circle-check"></i>
            Completar
          </button>
        `;
      }
      if (canNoShow) {
        actions += `
          <button
            class="btn btn--ghost btn--sm"
            data-no-show="${reservation.id}"
          >
            <i class="fa-solid fa-user-slash"></i>
            No asistió
          </button>
        `;
      }

      if (canCancel) {
        actions += `
          <button
            class="btn btn--ghost btn--sm"
            data-cancel="${reservation.id}"
          >
            <i class="fa-solid fa-ban"></i>
            Cancelar
          </button>
        `;
      }

      if (!actions) {
        actions = `
          <span
            class="text-muted"
            style="font-size: 13px"
          >
            —
          </span>
        `;
      }

      return `
        <tr>
          <td class="cell-strong">
            ${escapeHtml(
              reservation.client_name ||
              reservation.client ||
              "—"
            )}
          </td>

          <td>
            ${escapeHtml(
              reservation.service_name ||
              reservation.service ||
              "—"
            )}
          </td>

          <td>
            ${escapeHtml(
              reservation.employee_name ||
              reservation.employee ||
              "—"
            )}
          </td>

          <td>
            ${formatDate(
              reservation.reservation_date
            )}
          </td>

          <td>
            ${formatTime(
              reservation.start_time
            )}

            ${
              reservation.end_time
                ? " – " +
                  formatTime(
                    reservation.end_time
                  )
                : ""
            }
          </td>

          <td>
            ${statusBadge(
              reservation.status
            )}
          </td>

          <td>
            <div class="actions">
              ${actions}
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  body
    .querySelectorAll("[data-confirm]")
    .forEach((button) => {
      button.addEventListener(
        "click",
        () => {
          confirmReservation(
            button.dataset.confirm
          );
        }
      );
    });

    body
  .querySelectorAll("[data-complete]")
  .forEach((button) => {
    button.addEventListener(
      "click",
      () => {
        completeReservation(
          button.dataset.complete
        );
      }
    );
  });

  body
  .querySelectorAll("[data-no-show]")
  .forEach((button) => {
    button.addEventListener(
      "click",
      () => {
        markReservationNoShow(
          button.dataset.noShow
        );
      }
    );
  });

  body
    .querySelectorAll("[data-cancel]")
    .forEach((button) => {
      button.addEventListener(
        "click",
        () => {
          cancelReservation(
            button.dataset.cancel
          );
        }
      );
    });
}

async function openReservationModal() {
  if (_isEmployee) {
    toast(
      "Los empleados no pueden crear reservas.",
      "error"
    );

    return;
  }

  try {
    if (_services.length === 0) {
      _services = asArray(
        await api.services.list()
      );
    }

    if (_employees.length === 0) {
      _employees = asArray(
        await api.employees.list()
      );
    }
  } catch (error) {
    toast(
      "No se pudieron cargar los datos: " +
        error.message,
      "error"
    );

    return;
  }

  const activeServices = _services.filter(
    (service) =>
      service.active !== false
  );

  const activeEmployees = _employees.filter(
    (employee) =>
      employee.active !== false
  );

  if (activeServices.length === 0) {
    toast(
      "Primero registra un servicio activo.",
      "error"
    );

    return;
  }

  if (activeEmployees.length === 0) {
    toast(
      "Primero registra un empleado activo.",
      "error"
    );

    return;
  }

  const serviceOptions = activeServices
    .map(
      (service) => `
        <option value="${service.id}">
          ${escapeHtml(service.name)}
          · ${service.duration_minutes || "?"} min
        </option>
      `
    )
    .join("");

  const employeeOptions = activeEmployees
    .map(
      (employee) => `
        <option value="${employee.id}">
          ${escapeHtml(employee.full_name)}
        </option>
      `
    )
    .join("");

    const clientField = _isAdmin
    ? `
      <div class="field field--full">
        <label for="r_client_search">
          Buscar cliente
        </label>
  
        <input
          class="input"
          type="search"
          id="r_client_search"
          placeholder="Escribe el nombre o correo del cliente"
          autocomplete="off"
        />
  
        <select
          class="select"
          id="r_client_results"
          disabled
        >
          <option value="">
            Escribe para buscar clientes
          </option>
        </select>
  
        <input
          type="hidden"
          id="r_client"
          value=""
        />
  
        <div class="hint" id="r_client_hint">
          Selecciona un cliente de los resultados.
        </div>
      </div>
    `
    : "";

  const currentDate = new Date();

  const year =
    currentDate.getFullYear();

  const month = String(
    currentDate.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    currentDate.getDate()
  ).padStart(2, "0");

  const today =
    `${year}-${month}-${day}`;

  openModal({
    title: "Nueva reserva",

    bodyHtml: `
      <form id="resForm">
        ${clientField}

        <div class="form-grid">
          <div class="field">
            <label for="r_service">
              Servicio
            </label>

            <select
              class="select"
              id="r_service"
            >
              <option value="">
                Selecciona un servicio
              </option>

              ${serviceOptions}
            </select>
          </div>

          <div class="field">
            <label for="r_employee">
              Empleado
            </label>

            <select
              class="select"
              id="r_employee"
            >
              <option value="">
                Selecciona un empleado
              </option>

              ${employeeOptions}
            </select>
          </div>

          <div class="field">
            <label for="r_date">
              Fecha
            </label>

            <input
              class="input"
              type="date"
              id="r_date"
              min="${today}"
              value="${today}"
            />
          </div>

          <div class="field">
            <label for="r_time">
              Horario disponible
            </label>

            <select
              class="select"
              id="r_time"
              disabled
            >
              <option value="">
                Selecciona servicio,
                empleado y fecha
              </option>
            </select>

            <div
              class="hint"
              id="r_time_hint"
            >
              Los horarios se consultarán
              automáticamente.
            </div>
          </div>
        </div>

        <div class="field field--full">
          <label for="r_notes">
            Notas opcionales
          </label>

          <textarea
            class="textarea"
            id="r_notes"
            placeholder="Detalles adicionales..."
          ></textarea>
        </div>
      </form>
    `,

    footerHtml: `
      <button
        class="btn btn--ghost"
        id="cancelBtn"
      >
        Cancelar
      </button>

      <button
        class="btn btn--primary"
        id="saveBtn"
        disabled
      >
        Crear reserva
      </button>
    `,
  });

  const serviceSelect =
    document.getElementById("r_service");

  const employeeSelect =
    document.getElementById("r_employee");

  const dateInput =
    document.getElementById("r_date");

  const timeSelect =
    document.getElementById("r_time");

    const timeHint =
    document.getElementById("r_time_hint");
  
  const saveButton =
    document.getElementById("saveBtn");
  
  const cancelButton =
    document.getElementById("cancelBtn");
  
  const clientSearchInput =
    document.getElementById("r_client_search");
  
  const clientResultsSelect =
    document.getElementById("r_client_results");
  
  const clientHiddenInput =
    document.getElementById("r_client");
  
  const clientHint =
    document.getElementById("r_client_hint");
  
  let clientSearchTimer = null;
  
  async function searchClients() {
    if (!_isAdmin) {
      return;
    }
  
    const searchTerm =
      clientSearchInput.value.trim();
  
    clientHiddenInput.value = "";
    clientResultsSelect.disabled = true;
  
    if (searchTerm.length < 2) {
      clientResultsSelect.innerHTML = `
        <option value="">
          Escribe al menos 2 caracteres
        </option>
      `;
  
      clientHint.textContent =
        "Puedes buscar por nombre o correo.";
  
      return;
    }
  
    clientResultsSelect.innerHTML = `
      <option value="">
        Buscando clientes...
      </option>
    `;
  
    clientHint.textContent =
      "Consultando clientes registrados...";
  
    try {
      const clients =
        await api.users.clients(searchTerm);
  
      if (clients.length === 0) {
        clientResultsSelect.innerHTML = `
          <option value="">
            No se encontraron clientes
          </option>
        `;
  
        clientHint.textContent =
          "No hay clientes que coincidan con la búsqueda.";
  
        return;
      }
  
      const clientOptions = clients
        .map(
          (client) => `
            <option value="${client.id}">
              ${escapeHtml(client.full_name)}
              · ${escapeHtml(client.email)}
            </option>
          `
        )
        .join("");
  
      clientResultsSelect.innerHTML = `
        <option value="">
          Selecciona un cliente
        </option>
  
        ${clientOptions}
      `;
  
      clientResultsSelect.disabled = false;
  
      clientHint.textContent =
        `${clients.length} cliente(s) encontrado(s).`;
    } catch (error) {
      clientResultsSelect.innerHTML = `
        <option value="">
          Error al buscar clientes
        </option>
      `;
  
      clientHint.textContent =
        error.message;
  
      toast(
        error.message,
        "error"
      );
    }
  }
  
  if (_isAdmin) {
    clientSearchInput?.addEventListener(
      "input",
      () => {
        clearTimeout(clientSearchTimer);
  
        clientSearchTimer = setTimeout(
          searchClients,
          350
        );
      }
    );
  
    clientResultsSelect?.addEventListener(
      "change",
      () => {
        clientHiddenInput.value =
          clientResultsSelect.value;
  
        if (clientResultsSelect.value) {
          const selectedOption =
            clientResultsSelect.options[
              clientResultsSelect.selectedIndex
            ];
  
          clientHint.textContent =
            `Cliente seleccionado: ${selectedOption.textContent.trim()}`;
        } else {
          clientHint.textContent =
            "Selecciona un cliente de los resultados.";
        }
      }
    );
  }

  let slotsRequestNumber = 0;

  async function loadAvailableSlots() {
    const currentRequestNumber =
      ++slotsRequestNumber;

    const employeeId = parseInt(
      employeeSelect.value,
      10
    );

    const serviceId = parseInt(
      serviceSelect.value,
      10
    );

    const reservationDate =
      dateInput.value;

    timeSelect.disabled = true;
    saveButton.disabled = true;

    timeSelect.innerHTML = `
      <option value="">
        Selecciona servicio,
        empleado y fecha
      </option>
    `;

    if (
      Number.isNaN(employeeId) ||
      Number.isNaN(serviceId) ||
      !reservationDate
    ) {
      timeHint.textContent =
        "Selecciona un servicio, un empleado y una fecha.";

      return;
    }

    timeSelect.innerHTML = `
      <option value="">
        Consultando horarios...
      </option>
    `;

    timeHint.textContent =
      "Consultando disponibilidad del empleado...";

    try {
      const response =
        await api.availability.availableSlots(
          employeeId,
          serviceId,
          reservationDate
        );

      if (
        currentRequestNumber !==
        slotsRequestNumber
      ) {
        return;
      }

      const slots = Array.isArray(
        response.available_slots
      )
        ? response.available_slots
        : [];

      if (slots.length === 0) {
        timeSelect.innerHTML = `
          <option value="">
            No hay horarios disponibles
          </option>
        `;

        timeHint.textContent =
          "El empleado no tiene horarios libres para esta fecha.";

        return;
      }

      const slotOptions = slots
        .map(
          (slot) => `
            <option value="${slot}">
              ${formatTime(slot)}
            </option>
          `
        )
        .join("");

      timeSelect.innerHTML = `
        <option value="">
          Selecciona una hora
        </option>

        ${slotOptions}
      `;

      timeSelect.disabled = false;

      timeHint.textContent =
        `${slots.length} horario(s) disponible(s).`;
    } catch (error) {
      if (
        currentRequestNumber !==
        slotsRequestNumber
      ) {
        return;
      }

      timeSelect.innerHTML = `
        <option value="">
          No se pudieron cargar los horarios
        </option>
      `;

      timeHint.textContent =
        error.message;

      toast(
        error.message,
        "error"
      );
    }
  }

  serviceSelect.addEventListener(
    "change",
    loadAvailableSlots
  );

  employeeSelect.addEventListener(
    "change",
    loadAvailableSlots
  );

  dateInput.addEventListener(
    "change",
    loadAvailableSlots
  );

  timeSelect.addEventListener(
    "change",
    () => {
      saveButton.disabled =
        !timeSelect.value;
    }
  );

  cancelButton?.addEventListener(
    "click",
    closeModal
  );

  saveButton?.addEventListener(
    "click",
    async () => {
      const employeeId = parseInt(
        employeeSelect.value,
        10
      );

      const serviceId = parseInt(
        serviceSelect.value,
        10
      );

      const reservationDate =
        dateInput.value;

      const startTime =
        timeSelect.value;

      const notes = document
        .getElementById("r_notes")
        .value
        .trim();

      const payload = {
        employee_id: employeeId,
        service_id: serviceId,
        reservation_date: reservationDate,
        start_time: startTime,
        notes: notes,
      };

      if (_isAdmin) {
        const clientInput =
          document.getElementById("r_client");

        const clientId = parseInt(
          clientInput.value,
          10
        );

        if (
          !clientInput.value ||
          Number.isNaN(clientId)
        ) {
          toast(
            "Indica un ID de cliente válido.",
            "error"
          );

          return;
        }

        payload.client_id = clientId;
      }

      if (
        !payload.employee_id ||
        Number.isNaN(
          payload.employee_id
        )
      ) {
        toast(
          "Debes seleccionar un empleado válido.",
          "error"
        );

        return;
      }

      if (
        !payload.service_id ||
        Number.isNaN(
          payload.service_id
        )
      ) {
        toast(
          "Debes seleccionar un servicio válido.",
          "error"
        );

        return;
      }

      if (!payload.reservation_date) {
        toast(
          "La fecha es obligatoria.",
          "error"
        );

        return;
      }

      if (!payload.start_time) {
        toast(
          "Debes seleccionar un horario disponible.",
          "error"
        );

        return;
      }

      btnLoading(
        saveButton,
        true
      );

      try {
        const response =
          await api.reservations.create(
            payload
          );

        const emailSent =
          response &&
          (
            response.email_sent ||
            response.reservation?.email_sent
          );

        toast(
          emailSent
            ? "Reserva creada y correo enviado."
            : "Reserva creada correctamente.",
          "success"
        );

        closeModal();

        await loadReservations();
      } catch (error) {
        toast(
          error.message,
          "error"
        );

        btnLoading(
          saveButton,
          false
        );
      }
    }
  );
}

async function confirmReservation(id) {
  const ok = await confirmDialog({
    title: "Confirmar reserva",
    message:
      "Se marcará la reserva como confirmada. ¿Continuar?",
    confirmText: "Confirmar",
    danger: false,
  });

  if (!ok) {
    return;
  }

  try {
    await api.reservations.confirm(id);

    toast(
      "Reserva confirmada correctamente.",
      "success"
    );

    await loadReservations();
  } catch (error) {
    toast(
      error.message,
      "error"
    );
  }
}

async function completeReservation(id) {
  const ok = await confirmDialog({
    title: "Completar reserva",
    message:
      "La reserva se marcará como completada. ¿Deseas continuar?",
    confirmText: "Completar",
    danger: false,
  });

  if (!ok) {
    return;
  }

  try {
    await api.reservations.complete(id);

    toast(
      "Reserva completada correctamente.",
      "success"
    );

    await loadReservations();
  } catch (error) {
    toast(
      error.message,
      "error"
    );
  }
}

async function markReservationNoShow(id) {
  const ok = await confirmDialog({
    title: "Marcar como no asistió",
    message:
      "La reserva se marcará como no asistió. ¿Deseas continuar?",
    confirmText: "No asistió",
    danger: true,
  });

  if (!ok) {
    return;
  }

  try {
    await api.reservations.noShow(id);

    toast(
      "Reserva marcada como no asistió.",
      "success"
    );

    await loadReservations();
  } catch (error) {
    toast(
      error.message,
      "error"
    );
  }
}

async function cancelReservation(id) {
  const ok = await confirmDialog({
    title: "Cancelar reserva",
    message:
      "Esta acción cancelará la reserva. ¿Deseas continuar?",
    confirmText: "Sí, cancelar",
  });

  if (!ok) {
    return;
  }

  try {
    await api.reservations.cancel(id);

    toast(
      "Reserva cancelada correctamente.",
      "success"
    );

    await loadReservations();
  } catch (error) {
    toast(
      error.message,
      "error"
    );
  }
}

/* ---------- Helpers compartidos ---------- */

function asArray(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (!data) {
    return [];
  }

  return (
    data.items ||
    data.results ||
    data.data ||
    data.reservations ||
    data.services ||
    data.employees ||
    []
  );
}

function emptyRow(
  cols,
  icon,
  title,
  msg
) {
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
          <i
            class="fa-solid
            fa-triangle-exclamation"
          ></i>

          <h4>Error al cargar</h4>

          <p>
            ${escapeHtml(msg)}
          </p>
        </div>
      </td>
    </tr>
  `;
}

function btnLoading(btn, loading) {
  if (!btn) {
    return;
  }

  if (loading) {
    btn.dataset.original =
      btn.innerHTML;

    btn.disabled = true;

    btn.innerHTML = `
      <span class="spinner"></span>
    `;
  } else {
    btn.disabled = false;

    btn.innerHTML =
      btn.dataset.original;
  }
}