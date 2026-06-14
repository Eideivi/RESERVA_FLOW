from datetime import datetime, timedelta

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from app import db
from app.models import Reservation, Employee, Service, Availability, User
from app.utils.decorators import role_required
from app.utils.email import send_reservation_confirmation


reservation_bp = Blueprint("reservations", __name__)


def parse_date(value):
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


def parse_time(value):
    try:
        return datetime.strptime(value, "%H:%M").time()
    except (TypeError, ValueError):
        return None


def calculate_end_time(start_time, duration_minutes):
    start_datetime = datetime.combine(datetime.today(), start_time)
    end_datetime = start_datetime + timedelta(minutes=duration_minutes)
    return end_datetime.time()


def is_inside_availability(employee_id, reservation_date, start_time, end_time):
    # Python weekday(): lunes=0, martes=1, ..., domingo=6
    # Nuestro sistema: domingo=0, lunes=1, ..., sabado=6
    day_of_week = (reservation_date.weekday() + 1) % 7

    availability = Availability.query.filter_by(
        employee_id=employee_id,
        day_of_week=day_of_week,
        active=True
    ).first()

    if not availability:
        return False

    return availability.start_time <= start_time and end_time <= availability.end_time


def has_time_conflict(employee_id, reservation_date, start_time, end_time):
    existing_reservations = Reservation.query.filter(
        Reservation.employee_id == employee_id,
        Reservation.reservation_date == reservation_date,
        Reservation.status.in_(["pending", "confirmed"])
    ).all()

    for reservation in existing_reservations:
        if start_time < reservation.end_time and end_time > reservation.start_time:
            return True

    return False


@reservation_bp.route("", methods=["POST"])
@jwt_required()
def create_reservation():
    data = request.get_json()

    if not data:
        return jsonify({"error": "No se enviaron datos."}), 400

    current_user_id = int(get_jwt_identity())
    claims = get_jwt()
    user_role = claims.get("role")

    employee_id = data.get("employee_id")
    service_id = data.get("service_id")
    reservation_date_value = data.get("reservation_date")
    start_time_value = data.get("start_time")
    notes = data.get("notes")
    client_id = data.get("client_id")

    if not employee_id or not service_id or not reservation_date_value or not start_time_value:
        return jsonify({
            "error": "employee_id, service_id, reservation_date y start_time son obligatorios."
        }), 400

    if user_role == "admin":
        if not client_id:
            return jsonify({
                "error": "client_id es obligatorio cuando un admin crea una reserva."
            }), 400

        client = User.query.get(client_id)

        if not client:
            return jsonify({
                "error": "Cliente no encontrado."
            }), 404

        if client.role != "client":
            return jsonify({
                "error": "El client_id debe pertenecer a un usuario con rol client."
            }), 400

        final_client_id = client.id

    elif user_role == "client":
        final_client_id = current_user_id

    else:
        return jsonify({
            "error": "No tienes permisos para crear reservas."
        }), 403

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

    reservation_date = parse_date(reservation_date_value)
    start_time = parse_time(start_time_value)

    if not reservation_date:
        return jsonify({
            "error": "El formato de reservation_date debe ser YYYY-MM-DD."
        }), 400

    if not start_time:
        return jsonify({
            "error": "El formato de start_time debe ser HH:MM."
        }), 400

    end_time = calculate_end_time(start_time, service.duration_minutes)

    if not is_inside_availability(employee_id, reservation_date, start_time, end_time):
        return jsonify({
            "error": "El horario solicitado está fuera de la disponibilidad del empleado."
        }), 400

    if has_time_conflict(employee_id, reservation_date, start_time, end_time):
        return jsonify({
            "error": "El empleado ya tiene una reserva en ese horario."
        }), 409

    new_reservation = Reservation(
        client_id=final_client_id,
        employee_id=employee_id,
        service_id=service_id,
        reservation_date=reservation_date,
        start_time=start_time,
        end_time=end_time,
        status="pending",
        notes=notes
    )

    db.session.add(new_reservation)
    db.session.commit()

    email_sent = False

    try:
        email_sent = send_reservation_confirmation(new_reservation)
    except Exception as error:
        print(f"Error enviando correo de confirmacion: {error}")

    return jsonify({
        "message": "Reserva creada correctamente.",
        "email_sent": email_sent,
        "reservation": new_reservation.to_dict()
    }), 201


@reservation_bp.route("", methods=["GET"])
@jwt_required()
def get_reservations():
    current_user_id = int(get_jwt_identity())
    claims = get_jwt()
    user_role = claims.get("role")

    if user_role == "admin":
        reservations = Reservation.query.order_by(
            Reservation.reservation_date.asc(),
            Reservation.start_time.asc()
        ).all()

    elif user_role == "client":
        reservations = Reservation.query.filter_by(
            client_id=current_user_id
        ).order_by(
            Reservation.reservation_date.asc(),
            Reservation.start_time.asc()
        ).all()

    else:
        reservations = Reservation.query.filter_by(
            employee_id=current_user_id
        ).order_by(
            Reservation.reservation_date.asc(),
            Reservation.start_time.asc()
        ).all()

    return jsonify({
        "reservations": [
            reservation.to_dict() for reservation in reservations
        ]
    }), 200


@reservation_bp.route("/<int:reservation_id>", methods=["GET"])
@jwt_required()
def get_reservation(reservation_id):
    current_user_id = int(get_jwt_identity())
    claims = get_jwt()
    user_role = claims.get("role")

    reservation = Reservation.query.get(reservation_id)

    if not reservation:
        return jsonify({
            "error": "Reserva no encontrada."
        }), 404

    if user_role != "admin" and reservation.client_id != current_user_id:
        return jsonify({
            "error": "No tienes permisos para ver esta reserva."
        }), 403

    return jsonify({
        "reservation": reservation.to_dict()
    }), 200


@reservation_bp.route("/<int:reservation_id>/confirm", methods=["PATCH"])
@role_required("admin")
def confirm_reservation(reservation_id):
    reservation = Reservation.query.get(reservation_id)

    if not reservation:
        return jsonify({
            "error": "Reserva no encontrada."
        }), 404

    if reservation.status == "cancelled":
        return jsonify({
            "error": "No se puede confirmar una reserva cancelada."
        }), 400

    reservation.status = "confirmed"
    db.session.commit()

    return jsonify({
        "message": "Reserva confirmada correctamente.",
        "reservation": reservation.to_dict()
    }), 200


@reservation_bp.route("/<int:reservation_id>/cancel", methods=["PATCH"])
@jwt_required()
def cancel_reservation(reservation_id):
    current_user_id = int(get_jwt_identity())
    claims = get_jwt()
    user_role = claims.get("role")

    reservation = Reservation.query.get(reservation_id)

    if not reservation:
        return jsonify({
            "error": "Reserva no encontrada."
        }), 404

    if user_role != "admin" and reservation.client_id != current_user_id:
        return jsonify({
            "error": "No tienes permisos para cancelar esta reserva."
        }), 403

    if reservation.status == "cancelled":
        return jsonify({
            "error": "La reserva ya estaba cancelada."
        }), 400

    reservation.status = "cancelled"
    db.session.commit()

    return jsonify({
        "message": "Reserva cancelada correctamente.",
        "reservation": reservation.to_dict()
    }), 200