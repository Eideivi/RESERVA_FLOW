/**
 * api.js
 * Capa central de comunicación con el backend Flask de ReservaFlow.
 * Todas las peticiones pasan por aquí para centralizar el manejo
 * del token JWT, los encabezados y los errores HTTP.
 */

// URL base del backend Flask.
// En desarrollo utiliza Flask local.
// En el sitio publicado utiliza la API de Render.

const IS_LOCAL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

const API_URL = IS_LOCAL
  ? "http://127.0.0.1:5000/api"
  : "https://reservaflow-api.onrender.com/api";

// Claves usadas en localStorage.
const TOKEN_KEY = "reservaflow_token";
const USER_KEY = "reservaflow_user";

/* ------------------------------------------------------------------ */
/* Helpers de token                                                    */
/* ------------------------------------------------------------------ */

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function saveUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function getUser() {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

/* ------------------------------------------------------------------ */
/* Normalizadores de respuestas del backend                            */
/* ------------------------------------------------------------------ */

function unwrapArray(data, key) {
  if (Array.isArray(data)) return data;
  if (!data) return [];

  if (key && Array.isArray(data[key])) {
    return data[key];
  }

  return (
    data.items ||
    data.results ||
    data.data ||
    data.services ||
    data.employees ||
    data.availabilities ||
    data.reservations ||
    []
  );
}

function unwrapObject(data, key) {
  if (!data) return null;

  if (key && data[key]) {
    return data[key];
  }

  return data;
}

/* ------------------------------------------------------------------ */
/* Error personalizado para diferenciar fallos de la API               */
/* ------------------------------------------------------------------ */

class ApiError extends Error {
  constructor(status, message, payload) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

/* ------------------------------------------------------------------ */
/* Petición genérica                                                   */
/* ------------------------------------------------------------------ */

async function request(
  endpoint,
  {
    method = "GET",
    body = null,
    auth = true,
  } = {}
) {
  const headers = {
    "Content-Type": "application/json",
  };

  if (auth) {
    const token = getToken();

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  let response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : null,
    });
  } catch (networkError) {
    throw new ApiError(
      0,
      "No se pudo conectar con el servidor. Verifica que el backend Flask esté corriendo.",
      null
    );
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const text = await response.text();

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {
        message: text,
      };
    }
  }

  if (!response.ok) {
    const message = friendlyError(response.status, data);

    if (response.status === 401) {
      clearSession();
    }

    throw new ApiError(
      response.status,
      message,
      data
    );
  }

  return data;
}

/* ------------------------------------------------------------------ */
/* Mensajes amigables de error                                         */
/* ------------------------------------------------------------------ */

function friendlyError(status, data) {
  const backendMsg =
    data &&
    (
      data.message ||
      data.error ||
      data.msg
    );

  switch (status) {
    case 400:
      return backendMsg || "Los datos enviados no son válidos.";

    case 401:
      return backendMsg || "Tu sesión expiró. Inicia sesión de nuevo.";

    case 403:
      return backendMsg || "No tienes permisos para realizar esta acción.";

    case 404:
      return backendMsg || "No se encontró el recurso solicitado.";

    case 409:
      return backendMsg || "Hay un conflicto con los datos enviados.";

    case 422:
      return backendMsg || "Faltan datos o el formato es incorrecto.";

    case 500:
      return backendMsg || "Ocurrió un error en el servidor. Intenta más tarde.";

    default:
      return backendMsg || "Ocurrió un error inesperado.";
  }
}

/* ------------------------------------------------------------------ */
/* API agrupada por recurso                                            */
/* ------------------------------------------------------------------ */

const api = {
  // ----- Autenticación -----
  auth: {
    register: (data) =>
      request("/auth/register", {
        method: "POST",
        body: data,
        auth: false,
      }),

    login: (data) =>
      request("/auth/login", {
        method: "POST",
        body: data,
        auth: false,
      }),

    me: async () => {
      const data = await request("/auth/me");

      return unwrapObject(
        data,
        "user"
      );
    },

    updateMe: async (data) => {
      const response = await request("/auth/me", {
        method: "PUT",
        body: data,
      });

      return unwrapObject(
        response,
        "user"
      );
    },
  },

  // ----- Servicios -----
  services: {
    list: async () => {
      const data = await request("/services");

      return unwrapArray(
        data,
        "services"
      );
    },

    get: async (id) => {
      const data = await request(`/services/${id}`);

      return unwrapObject(
        data,
        "service"
      );
    },

    create: (data) =>
      request("/services", {
        method: "POST",
        body: data,
      }),

    update: (id, data) =>
      request(`/services/${id}`, {
        method: "PUT",
        body: data,
      }),

    remove: (id) =>
      request(`/services/${id}`, {
        method: "DELETE",
      }),
  },

  // ----- Empleados -----
  employees: {
    list: async () => {
      const data = await request("/employees");

      return unwrapArray(
        data,
        "employees"
      );
    },

    get: async (id) => {
      const data = await request(`/employees/${id}`);

      return unwrapObject(
        data,
        "employee"
      );
    },

    create: (data) =>
      request("/employees", {
        method: "POST",
        body: data,
      }),

    update: (id, data) =>
      request(`/employees/${id}`, {
        method: "PUT",
        body: data,
      }),

    remove: (id) =>
      request(`/employees/${id}`, {
        method: "DELETE",
      }),
  },

  // ----- Disponibilidad -----
  availability: {
    list: async () => {
      const data = await request("/availability");

      return unwrapArray(
        data,
        "availabilities"
      );
    },

    byEmployee: async (employeeId) => {
      const data = await request(
        `/availability?employee_id=${employeeId}`
      );

      return unwrapArray(
        data,
        "availabilities"
      );
    },

    availableSlots: async (
      employeeId,
      serviceId,
      date
    ) => {
      const params = new URLSearchParams({
        employee_id: employeeId,
        service_id: serviceId,
        date: date,
      });

      return request(
        `/availability/slots?${params.toString()}`
      );
    },

    get: async (id) => {
      const data = await request(
        `/availability/${id}`
      );

      return unwrapObject(
        data,
        "availability"
      );
    },

    create: (data) =>
      request("/availability", {
        method: "POST",
        body: data,
      }),

    update: (id, data) =>
      request(`/availability/${id}`, {
        method: "PUT",
        body: data,
      }),

    remove: (id) =>
      request(`/availability/${id}`, {
        method: "DELETE",
      }),
  },

  // ----- Usuarios -----
users: {
  list: async (search = "", role = "") => {
    const params = new URLSearchParams();

    if (search.trim()) {
      params.set("search", search.trim());
    }

    if (role.trim()) {
      params.set("role", role.trim());
    }

    const query = params.toString();

    const endpoint = query
      ? `/users?${query}`
      : "/users";

    const data = await request(endpoint);

    return unwrapArray(data, "users");
  },

  clients: async (search = "") => {
    const params = new URLSearchParams();

    if (search.trim()) {
      params.set("search", search.trim());
    }

    const query = params.toString();

    const endpoint = query
      ? `/users/clients?${query}`
      : "/users/clients";

    const data = await request(endpoint);

    return unwrapArray(data, "clients");
  },
},

  // ----- Reservas -----
  reservations: {
    list: async () => {
      const data = await request("/reservations");

      return unwrapArray(
        data,
        "reservations"
      );
    },

    get: async (id) => {
      const data = await request(
        `/reservations/${id}`
      );

      return unwrapObject(
        data,
        "reservation"
      );
    },

    create: (data) =>
      request("/reservations", {
        method: "POST",
        body: data,
      }),

      confirm: (id) =>
        request(
          `/reservations/${id}/confirm`,
          {
            method: "PATCH",
          }
        ),
      
      complete: (id) =>
        request(
          `/reservations/${id}/complete`,
          {
            method: "PATCH",
          }
        ),
      
      noShow: (id) =>
        request(
          `/reservations/${id}/no-show`,
          {
            method: "PATCH",
          }
        ),
      
      cancel: (id) =>
        request(
          `/reservations/${id}/cancel`,
          {
            method: "PATCH",
          }
        ),

    cancel: (id) =>
      request(
        `/reservations/${id}/cancel`,
        {
          method: "PATCH",
        }
      ),
  },
};