from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    jwt_required,
    get_jwt_identity,
    get_jwt
)

from app import db
from app.models import Reservation, Employee, Service, User
from app.utils.decorators import role_required
from app.utils.email import send_reservation_confirmation
from app.utils.scheduling import (
    parse_date,
    parse_time,
    calculate_end_time,
    is_inside_availability,
    has_time_conflict
)


reservation_bp = Blueprint("reservations", __name__)


@reservation_bp.route("", methods=["POST"])
@jwt_required()
def create_reservation():
    data = request.get_json()

    if not data:
        return jsonify({
            "error": "No se enviaron datos."
        }), 400

    current_user_id = int(get_jwt_identity())
    claims = get_jwt()
    user_role = claims.get("role")

    employee_id = data.get("employee_id")
    service_id = data.get("service_id")
    reservation_date_value = data.get("reservation_date")
    start_time_value = data.get("start_time")
    notes = data.get("notes")
    client_id = data.get("client_id")

    if (
        not employee_id
        or not service_id
        or not reservation_date_value
        or not start_time_value
    ):
        return jsonify({
            "error": (
                "employee_id, service_id, reservation_date "
                "y start_time son obligatorios."
            )
        }), 400

    if user_role == "admin":
        if not client_id:
            return jsonify({
                "error": (
                    "client_id es obligatorio cuando un admin "
                    "crea una reserva."
                )
            }), 400

        client = User.query.get(client_id)

        if not client:
            return jsonify({
                "error": "Cliente no encontrado."
            }), 404

        if client.role != "client":
            return jsonify({
                "error": (
                    "El client_id debe pertenecer a un usuario "
                    "con rol client."
                )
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
            "error": (
                "El formato de reservation_date debe ser "
                "YYYY-MM-DD."
            )
        }), 400

    if not start_time:
        return jsonify({
            "error": "El formato de start_time debe ser HH:MM."
        }), 400

    end_time = calculate_end_time(
        start_time,
        service.duration_minutes
    )

    if not is_inside_availability(
        employee_id,
        reservation_date,
        start_time,
        end_time
    ):
        return jsonify({
            "error": (
                "El horario solicitado está fuera de la "
                "disponibilidad del empleado."
            )
        }), 400

    if has_time_conflict(
        employee_id,
        reservation_date,
        start_time,
        end_time
    ):
        return jsonify({
            "error": (
                "El empleado ya tiene una reserva en ese horario."
            )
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
        email_sent = send_reservation_confirmation(
            new_reservation
        )
    except Exception as error:
        print(
            "Error enviando correo de confirmación: "
            f"{error}"
        )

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
            reservation.to_dict()
            for reservation in reservations
        ]
    }), 200


@reservation_bp.route(
    "/<int:reservation_id>",
    methods=["GET"]
)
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

    if (
        user_role != "admin"
        and reservation.client_id != current_user_id
    ):
        return jsonify({
            "error": "No tienes permisos para ver esta reserva."
        }), 403

    return jsonify({
        "reservation": reservation.to_dict()
    }), 200


@reservation_bp.route(
    "/<int:reservation_id>/confirm",
    methods=["PATCH"]
)
@role_required("admin")
def confirm_reservation(reservation_id):
    reservation = Reservation.query.get(reservation_id)

    if not reservation:
        return jsonify({
            "error": "Reserva no encontrada."
        }), 404

    if reservation.status == "confirmed":
        return jsonify({
            "error": "La reserva ya está confirmada."
        }), 400

    if reservation.status == "cancelled":
        return jsonify({
            "error": "No se puede confirmar una reserva cancelada."
        }), 400

    if reservation.status == "completed":
        return jsonify({
            "error": "No se puede confirmar una reserva completada."
        }), 400

    if reservation.status != "pending":
        return jsonify({
            "error": (
                "Solo se pueden confirmar reservas pendientes."
            )
        }), 400

    reservation.status = "confirmed"
    db.session.commit()

    return jsonify({
        "message": "Reserva confirmada correctamente.",
        "reservation": reservation.to_dict()
    }), 200


@reservation_bp.route(
    "/<int:reservation_id>/complete",
    methods=["PATCH"]
)
@role_required("admin")
def complete_reservation(reservation_id):
    reservation = Reservation.query.get(reservation_id)

    if not reservation:
        return jsonify({
            "error": "Reserva no encontrada."
        }), 404

    if reservation.status == "completed":
        return jsonify({
            "error": "La reserva ya está completada."
        }), 400

    if reservation.status == "cancelled":
        return jsonify({
            "error": "No se puede completar una reserva cancelada."
        }), 400

    if reservation.status == "pending":
        return jsonify({
            "error": (
                "La reserva debe confirmarse antes de completarla."
            )
        }), 400

    if reservation.status != "confirmed":
        return jsonify({
            "error": (
                "Solo se pueden completar reservas confirmadas."
            )
        }), 400

    reservation.status = "completed"
    db.session.commit()

    return jsonify({
        "message": "Reserva completada correctamente.",
        "reservation": reservation.to_dict()
    }), 200


@reservation_bp.route(
    "/<int:reservation_id>/cancel",
    methods=["PATCH"]
)
@reservation_bp.route(
    "/<int:reservation_id>/no-show",
    methods=["PATCH"]
)
@role_required("admin")
def mark_reservation_no_show(reservation_id):
    reservation = Reservation.query.get(reservation_id)

    if not reservation:
        return jsonify({
            "error": "Reserva no encontrada."
        }), 404

    if reservation.status == "no_show":
        return jsonify({
            "error": "La reserva ya está marcada como no asistió."
        }), 400

    if reservation.status == "cancelled":
        return jsonify({
            "error": (
                "No se puede marcar como no asistió "
                "una reserva cancelada."
            )
        }), 400

    if reservation.status == "completed":
        return jsonify({
            "error": (
                "No se puede marcar como no asistió "
                "una reserva completada."
            )
        }), 400

    if reservation.status == "pending":
        return jsonify({
            "error": (
                "La reserva debe estar confirmada antes "
                "de marcarla como no asistió."
            )
        }), 400

    if reservation.status != "confirmed":
        return jsonify({
            "error": (
                "Solo se pueden marcar como no asistió "
                "las reservas confirmadas."
            )
        }), 400

    reservation.status = "no_show"
    db.session.commit()

    return jsonify({
        "message": "Reserva marcada como no asistió correctamente.",
        "reservation": reservation.to_dict()
    }), 200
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

    if (
        user_role != "admin"
        and reservation.client_id != current_user_id
    ):
        return jsonify({
            "error": (
                "No tienes permisos para cancelar esta reserva."
            )
        }), 403

    if reservation.status == "cancelled":
        return jsonify({
            "error": "La reserva ya estaba cancelada."
        }), 400

    if reservation.status == "completed":
        return jsonify({
            "error": (
                "No se puede cancelar una reserva completada."
            )
        }), 400

    reservation.status = "cancelled"
    db.session.commit()

    return jsonify({
        "message": "Reserva cancelada correctamente.",
        "reservation": reservation.to_dict()
    }), 200