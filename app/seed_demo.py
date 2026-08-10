import os
from datetime import date, time, timedelta

from werkzeug.security import generate_password_hash

from app import db
from app.models import (
    User,
    Employee,
    Service,
    Availability,
    Reservation,
)


def seed_demo_data():
    """
    Crea o actualiza los datos de demostración de Hair Shelter.

    El proceso es idempotente:
    puede ejecutarse varias veces sin duplicar registros.
    """

    admin_email = os.getenv(
        "DEMO_ADMIN_EMAIL",
        "admin@hairshelter.demo",
    ).strip().lower()

    client_email = os.getenv(
        "DEMO_CLIENT_EMAIL",
        "cliente@hairshelter.demo",
    ).strip().lower()

    admin_password = os.getenv("DEMO_ADMIN_PASSWORD")
    client_password = os.getenv("DEMO_CLIENT_PASSWORD")

    if not admin_password:
        raise RuntimeError(
            "Debes configurar la variable DEMO_ADMIN_PASSWORD."
        )

    if not client_password:
        raise RuntimeError(
            "Debes configurar la variable DEMO_CLIENT_PASSWORD."
        )

    try:
        # ---------------------------------------------------------
        # Usuarios
        # ---------------------------------------------------------

        admin = User.query.filter_by(
            email=admin_email
        ).first()

        if not admin:
            admin = User(
                full_name="Administrador Hair Shelter",
                email=admin_email,
                password_hash="",
                role="admin",
            )

            db.session.add(admin)

        admin.full_name = "Administrador Hair Shelter"
        admin.role = "admin"
        admin.password_hash = generate_password_hash(
            admin_password,
            method="pbkdf2:sha256",
        )

        client = User.query.filter_by(
            email=client_email
        ).first()

        if not client:
            client = User(
                full_name="Cliente de Demostración",
                email=client_email,
                password_hash="",
                role="client",
            )

            db.session.add(client)

        client.full_name = "Cliente de Demostración"
        client.role = "client"
        client.password_hash = generate_password_hash(
            client_password,
            method="pbkdf2:sha256",
        )

        db.session.flush()

        # ---------------------------------------------------------
        # Empleados
        # ---------------------------------------------------------

        employee_data = [
            {
                "full_name": "Juan Pérez",
                "email": "juan@hairshelter.demo",
                "phone": "809-555-0101",
            },
            {
                "full_name": "Ana Martínez",
                "email": "ana@hairshelter.demo",
                "phone": "809-555-0102",
            },
        ]

        employees = []

        for data in employee_data:
            employee = Employee.query.filter_by(
                email=data["email"]
            ).first()

            if not employee:
                employee = Employee(
                    email=data["email"],
                )

                db.session.add(employee)

            employee.full_name = data["full_name"]
            employee.phone = data["phone"]
            employee.active = True

            employees.append(employee)

        db.session.flush()

        # ---------------------------------------------------------
        # Servicios
        # ---------------------------------------------------------

        service_data = [
            {
                "name": "Corte de pelo",
                "description": (
                    "Corte personalizado según el estilo "
                    "y preferencia del cliente."
                ),
                "duration_minutes": 30,
                "price": 900.00,
            },
            {
                "name": "Lavado y secado",
                "description": (
                    "Lavado profesional y secado con acabado."
                ),
                "duration_minutes": 45,
                "price": 1200.00,
            },
            {
                "name": "Tratamiento capilar",
                "description": (
                    "Tratamiento de hidratación y cuidado "
                    "profundo del cabello."
                ),
                "duration_minutes": 60,
                "price": 1800.00,
            },
        ]

        services = []

        for data in service_data:
            service = Service.query.filter_by(
                name=data["name"]
            ).first()

            if not service:
                service = Service(
                    name=data["name"],
                    duration_minutes=data["duration_minutes"],
                    price=data["price"],
                )

                db.session.add(service)

            service.description = data["description"]
            service.duration_minutes = data["duration_minutes"]
            service.price = data["price"]
            service.active = True

            services.append(service)

        db.session.flush()

        # ---------------------------------------------------------
        # Disponibilidad
        # 0 = lunes, 5 = sábado
        # ---------------------------------------------------------

        for employee in employees:
            for day_of_week in range(6):
                availability = Availability.query.filter_by(
                    employee_id=employee.id,
                    day_of_week=day_of_week,
                ).first()

                if not availability:
                    availability = Availability(
                        employee_id=employee.id,
                        day_of_week=day_of_week,
                        start_time=time(9, 0),
                        end_time=time(17, 0),
                        active=True,
                    )

                    db.session.add(availability)
                else:
                    availability.start_time = time(9, 0)
                    availability.end_time = time(17, 0)
                    availability.active = True

        # ---------------------------------------------------------
        # Reserva futura de ejemplo
        # ---------------------------------------------------------

        reservation_date = date.today() + timedelta(days=1)

        # Evita crear la reserva un domingo.
        while reservation_date.weekday() == 6:
            reservation_date += timedelta(days=1)

        demo_employee = employees[0]
        demo_service = services[0]

        reservation = Reservation.query.filter_by(
            client_id=client.id,
            employee_id=demo_employee.id,
            service_id=demo_service.id,
            reservation_date=reservation_date,
            start_time=time(10, 0),
        ).first()

        if not reservation:
            reservation = Reservation(
                client_id=client.id,
                employee_id=demo_employee.id,
                service_id=demo_service.id,
                reservation_date=reservation_date,
                start_time=time(10, 0),
                end_time=time(10, 30),
                status="confirmed",
                notes="Reserva creada para la demostración final.",
            )

            db.session.add(reservation)
        else:
            reservation.end_time = time(10, 30)
            reservation.status = "confirmed"
            reservation.notes = (
                "Reserva creada para la demostración final."
            )

        db.session.commit()

        return {
            "admin_email": admin.email,
            "client_email": client.email,
            "employees": len(employees),
            "services": len(services),
            "availabilities": len(employees) * 6,
            "reservation_date": reservation_date.isoformat(),
        }

    except Exception:
        db.session.rollback()
        raise