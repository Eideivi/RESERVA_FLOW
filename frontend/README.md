# ReservaFlow — Frontend

Interfaz web del sistema **ReservaFlow**, una plataforma para la gestión de citas y reservas de pequeños negocios de servicios (barberías, salones de belleza, spas, consultorios y centros estéticos).

Este repositorio contiene únicamente el **frontend**, construido con **HTML5, CSS3 y JavaScript Vanilla (ES6+)**, que consume la API REST del backend en Flask mediante `fetch`.

> Proyecto Integrador II — Universidad

---

## Tecnologías

- HTML5 semántico
- CSS3 (diseño responsive *mobile first*, sin frameworks)
- JavaScript Vanilla ES6+ (sin React, Angular, Vue ni jQuery)
- [Font Awesome 6](https://fontawesome.com/) (iconos, vía CDN)
- [Chart.js 4](https://www.chartjs.org/) (reportes, vía CDN)

---

## Estructura del proyecto

```text
frontend/
├── index.html            # Página de entrada / redirección
├── login.html            # Inicio de sesión
├── register.html         # Registro
├── dashboard.html        # Panel principal
│
├── pages/
│   ├── services.html       # Gestión de servicios (admin)
│   ├── employees.html      # Gestión de empleados (admin)
│   ├── availability.html   # Disponibilidad semanal (admin)
│   ├── reservations.html   # Reservas (todos los roles)
│   ├── profile.html        # Perfil del usuario
│   └── reports.html        # Reportes con gráficas (admin)
│
├── assets/
│   ├── css/
│   │   ├── main.css         # Tokens de diseño, base, botones, badges
│   │   ├── auth.css         # Pantallas de login/registro
│   │   ├── dashboard.css    # Shell de la app (sidebar, topbar)
│   │   └── components.css   # Tarjetas, tablas, formularios, modales
│   │
│   ├── js/
│   │   ├── api.js           # Configuración de la API + capa fetch
│   │   ├── auth.js          # Sesión, guardas de ruta, layout, modales, toasts
│   │   ├── login.js         # Lógica del login
│   │   ├── register.js      # Lógica del registro
│   │   ├── dashboard.js     # Métricas y reservas recientes
│   │   ├── services.js      # CRUD de servicios
│   │   ├── employees.js     # CRUD de empleados
│   │   ├── availability.js  # CRUD de disponibilidad (calendario)
│   │   ├── reservations.js  # Reservas: crear, confirmar, cancelar
│   │   ├── reports.js       # Gráficas con Chart.js
│   │   └── profile.js       # Ver/actualizar perfil
│   │
│   └── images/
│
└── README.md
```

---

## Configuración

La URL del backend se define en **un solo lugar**: `assets/js/api.js`.

```js
const API_URL = "http://localhost:5000/api";
```

Cámbiala si tu API Flask corre en otro host o puerto.

---

## Cómo ejecutar el frontend localmente

El frontend es estático, así que basta con servir la carpeta `frontend/` por HTTP.
**No abras los archivos con `file://`**, porque las peticiones `fetch` y el `localStorage` se comportan mejor bajo `http://`.

### Opción 1 — Python (recomendada, ya tienes Python)

```bash
cd frontend
python3 -m http.server 5500
```

Abre: <http://localhost:5500>

### Opción 2 — Extensión Live Server (VS Code)

1. Instala la extensión **Live Server**.
2. Clic derecho en `index.html` → **Open with Live Server**.

### Opción 3 — Node (si lo tienes)

```bash
cd frontend
npx serve -l 5500
```

---

## Conexión con el backend Flask (CORS)

Como el frontend (puerto 5500) y el backend (puerto 5000) corren en orígenes distintos,
el backend debe permitir CORS. En tu proyecto Flask:

```bash
pip install flask-cors
```

```python
# app/__init__.py
from flask_cors import CORS

def create_app():
    app = Flask(__name__)
    # ...
    CORS(app, resources={r"/api/*": {"origins": "*"}})
    return app
```

Para producción, reemplaza `"*"` por el origen real del frontend.

---

## Roles y permisos

| Función                          | admin | client | employee |
|----------------------------------|:-----:|:------:|:--------:|
| Ver panel y reservas             |  ✓    |   ✓    |    ✓     |
| Crear reserva                    |  ✓    |   ✓    |          |
| Confirmar / cancelar reserva     |  ✓    |  (propias) | ✓    |
| Gestionar servicios              |  ✓    |        |          |
| Gestionar empleados              |  ✓    |        |          |
| Gestionar disponibilidad         |  ✓    |        |          |
| Ver reportes                     |  ✓    |        |          |
| Editar su perfil                 |  ✓    |   ✓    |    ✓     |

- El **admin**, al crear una reserva, indica el `client_id` del cliente real.
- El **client** crea reservas para sí mismo.

---

## Endpoints consumidos

| Recurso        | Método y ruta                                  |
|----------------|------------------------------------------------|
| Auth           | `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/auth/me` |
| Servicios      | `GET/POST /api/services`, `GET/PUT/DELETE /api/services/:id` |
| Empleados      | `GET/POST /api/employees`, `GET/PUT/DELETE /api/employees/:id` |
| Disponibilidad | `GET/POST /api/availability`, `GET/PUT/DELETE /api/availability/:id` |
| Reservas       | `GET/POST /api/reservations`, `GET /api/reservations/:id`, `PATCH /api/reservations/:id/confirm`, `PATCH /api/reservations/:id/cancel` |

---

## Seguridad en el cliente

- El **JWT** se guarda en `localStorage` tras el login.
- `authGuard()` protege las páginas privadas: sin token, redirige al login.
- `requireRole(...)` restringe páginas a roles específicos.
- `logout()` elimina el token y los datos de sesión.
- Todas las peticiones autenticadas envían `Authorization: Bearer <token>`.
- Ante un `401`, la sesión se limpia automáticamente.
- Manejo amigable de errores `400 / 401 / 403 / 404 / 500`.

---

## Flujo de prueba sugerido

1. Levanta el backend Flask en `http://localhost:5000`.
2. Sirve este frontend en `http://localhost:5500`.
3. Crea un usuario **admin** desde la pantalla de registro.
4. Inicia sesión y agrega **servicios**, **empleados** y **disponibilidad**.
5. Crea una **reserva** y luego **confírmala** o **cancélala**.
6. Revisa la sección de **reportes**.

---

## Notas

- Si ves *"No se pudo conectar con el servidor"*, verifica que el backend esté corriendo y que CORS esté habilitado.
- El diseño es responsive: el menú lateral se colapsa en escritorio y se convierte en menú deslizable en móvil.

---

## Licencia

Uso académico — Proyecto Integrador II.
