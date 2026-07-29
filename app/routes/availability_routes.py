from datetime import datetime

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required

from app import db
from app.models import Availability, Employee, Service
from app.utils.decorators import role_required
from app.utils.scheduling import (
    parse_date,
    generate_available_slots
)


availability_bp = Blueprint("availability", __name__)


def parse_time(value):
    try:
        return datetime.strptime(value, "%H:%M").time()
    except (TypeError, ValueError):
        return None


@availability_bp.route("", methods=["POST"])
@role_required("admin")
def create_availability():
    data = request.get_json()

    if not data:
        return jsonify({
            "error": "No se enviaron datos."
        }), 400

    employee_id = data.get("employee_id")
    day_of_week = data.get("day_of_week")
    start_time_value = data.get("start_time")
    end_time_value = data.get("end_time")

    if (
        employee_id is None
        or day_of_week is None
        or not start_time_value
        or not end_time_value
    ):
        return jsonify({
            "error": (
                "employee_id, day_of_week, start_time "
                "y end_time son obligatorios."
            )
        }), 400

    employee = Employee.query.get(employee_id)

    if not employee or not employee.active:
        return jsonify({
            "error": "Empleado no encontrado o inactivo."
        }), 404

    if (
        not isinstance(day_of_week, int)
        or day_of_week < 0
        or day_of_week > 6
    ):
        return jsonify({
            "error": "day_of_week debe ser un número entre 0 y 6."
        }), 400

    start_time = parse_time(start_time_value)
    end_time = parse_time(end_time_value)

    if not start_time or not end_time:
        return jsonify({
            "error": (
                "El formato de hora debe ser HH:MM. "
                "Ejemplo: 09:00."
            )
        }), 400

    if start_time >= end_time:
        return jsonify({
            "error": (
                "La hora de inicio debe ser menor "
                "que la hora de fin."
            )
        }), 400

    existing_availability = Availability.query.filter_by(
        employee_id=employee_id,
        day_of_week=day_of_week,
        active=True
    ).first()

    if existing_availability:
        return jsonify({
            "error": (
                "Este empleado ya tiene una disponibilidad "
                "activa registrada para ese día."
            )
        }), 409

    new_availability = Availability(
        employee_id=employee_id,
        day_of_week=day_of_week,
        start_time=start_time,
        end_time=end_time
    )

    db.session.add(new_availability)
    db.session.commit()

    return jsonify({
        "message": "Disponibilidad creada correctamente.",
        "availability": new_availability.to_dict()
    }), 201


@availability_bp.route("", methods=["GET"])
@jwt_required()
def get_availabilities():
    employee_id = request.args.get(
        "employee_id",
        type=int
    )

    query = Availability.query.filter_by(active=True)

    if employee_id:
        query = query.filter_by(employee_id=employee_id)

    availabilities = query.all()

    return jsonify({
        "availabilities": [
            availability.to_dict()
            for availability in availabilities
        ]
    }), 200


@availability_bp.route("/slots", methods=["GET"])
@jwt_required()
def get_available_slots():
    employee_id = request.args.get(
        "employee_id",
        type=int
    )

    service_id = request.args.get(
        "service_id",
        type=int
    )

    reservation_date_value = request.args.get("date")

    if (
        not employee_id
        or not service_id
        or not reservation_date_value
    ):
        return jsonify({
            "error": (
                "employee_id, service_id y date "
                "son parámetros obligatorios."
            )
        }), 400

    employee = Employee.query.get(employee_id)

    if not employee or not employee.active:
        return jsonify({
            "error": "Empleado no encontrado o inactivo."
        }), 404

    service = Service.query.get(service_id)

    if not service or not service.active:
        return jsonify({
            "error": "Servicio no encontrado o inactivo."
        }), 404

    reservation_date = parse_date(
        reservation_date_value
    )

    if not reservation_date:
        return jsonify({
            "error": (
                "El formato de date debe ser YYYY-MM-DD."
            )
        }), 400

    if reservation_date < datetime.now().date():
        return jsonify({
            "error": (
                "No se pueden consultar horarios "
                "de fechas pasadas."
            )
        }), 400

    available_slots = generate_available_slots(
        employee_id=employee.id,
        reservation_date=reservation_date,
        duration_minutes=service.duration_minutes,
        interval_minutes=30
    )

    return jsonify({
        "employee_id": employee.id,
        "employee_name": employee.full_name,
        "service_id": service.id,
        "service_name": service.name,
        "date": reservation_date.isoformat(),
        "duration_minutes": service.duration_minutes,
        "available_slots": available_slots
    }), 200


@availability_bp.route(
    "/<int:availability_id>",
    methods=["GET"]
)
@jwt_required()
def get_availability(availability_id):
    availability = Availability.query.get(
        availability_id
    )

    if not availability:
        return jsonify({
            "error": "Disponibilidad no encontrada."
        }), 404

    return jsonify({
        "availability": availability.to_dict()
    }), 200


@availability_bp.route(
    "/<int:availability_id>",
    methods=["PUT"]
)
@role_required("admin")
def update_availability(availability_id):
    availability = Availability.query.get(
        availability_id
    )

    if not availability:
        return jsonify({
            "error": "Disponibilidad no encontrada."
        }), 404

    data = request.get_json()

    if not data:
        return jsonify({
            "error": "No se enviaron datos."
        }), 400

    day_of_week = data.get(
        "day_of_week",
        availability.day_of_week
    )

    start_time_value = data.get("start_time")
    end_time_value = data.get("end_time")

    if (
        not isinstance(day_of_week, int)
        or day_of_week < 0
        or day_of_week > 6
    ):
        return jsonify({
            "error": "day_of_week debe ser un número entre 0 y 6."
        }), 400

    start_time = availability.start_time
    end_time = availability.end_time

    if start_time_value:
        parsed_start_time = parse_time(
            start_time_value
        )

        if not parsed_start_time:
            return jsonify({
                "error": (
                    "El formato de start_time debe ser HH:MM."
                )
            }), 400

        start_time = parsed_start_time

    if end_time_value:
        parsed_end_time = parse_time(
            end_time_value
        )

        if not parsed_end_time:
            return jsonify({
                "error": (
                    "El formato de end_time debe ser HH:MM."
                )
            }), 400

        end_time = parsed_end_time

    if start_time >= end_time:
        return jsonify({
            "error": (
                "La hora de inicio debe ser menor "
                "que la hora de fin."
            )
        }), 400

    availability.day_of_week = day_of_week
    availability.start_time = start_time
    availability.end_time = end_time

    db.session.commit()

    return jsonify({
        "message": "Disponibilidad actualizada correctamente.",
        "availability": availability.to_dict()
    }), 200


@availability_bp.route(
    "/<int:availability_id>",
    methods=["DELETE"]
)
@role_required("admin")
def delete_availability(availability_id):
    availability = Availability.query.get(
        availability_id
    )

    if not availability:
        return jsonify({
            "error": "Disponibilidad no encontrada."
        }), 404

    availability.active = False

    db.session.commit()

    return jsonify({
        "message": "Disponibilidad desactivada correctamente."
    }), 200