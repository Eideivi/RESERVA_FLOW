from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.utils.decorators import role_required

from app import db
from app.models import Service

service_bp = Blueprint("services", __name__)


@service_bp.route("", methods=["POST"])
@role_required("admin")
def create_service():
    data = request.get_json()

    if not data:
        return jsonify({"error": "No se enviaron datos."}), 400

    name = data.get("name")
    description = data.get("description")
    duration_minutes = data.get("duration_minutes")
    price = data.get("price")

    if not name or duration_minutes is None or price is None:
        return jsonify({
            "error": "Nombre, duración y precio son obligatorios."
        }), 400

    if duration_minutes <= 0:
        return jsonify({
            "error": "La duración debe ser mayor que cero."
        }), 400

    if price < 0:
        return jsonify({
            "error": "El precio no puede ser negativo."
        }), 400

    new_service = Service(
        name=name,
        description=description,
        duration_minutes=duration_minutes,
        price=price
    )

    db.session.add(new_service)
    db.session.commit()

    return jsonify({
        "message": "Servicio creado correctamente.",
        "service": new_service.to_dict()
    }), 201


@service_bp.route("", methods=["GET"])
@jwt_required()
def get_services():
    services = Service.query.filter_by(active=True).all()

    return jsonify({
        "services": [service.to_dict() for service in services]
    }), 200


@service_bp.route("/<int:service_id>", methods=["GET"])
@jwt_required()
def get_service(service_id):
    service = Service.query.get(service_id)

    if not service:
        return jsonify({
            "error": "Servicio no encontrado."
        }), 404

    return jsonify({
        "service": service.to_dict()
    }), 200


@service_bp.route("/<int:service_id>", methods=["PUT"])
@role_required("admin")
def update_service(service_id):
    service = Service.query.get(service_id)

    if not service:
        return jsonify({
            "error": "Servicio no encontrado."
        }), 404

    data = request.get_json()

    if not data:
        return jsonify({
            "error": "No se enviaron datos."
        }), 400

    service.name = data.get("name", service.name)
    service.description = data.get("description", service.description)
    service.duration_minutes = data.get(
        "duration_minutes",
        service.duration_minutes
    )
    service.price = data.get("price", service.price)

    if service.duration_minutes <= 0:
        return jsonify({
            "error": "La duración debe ser mayor que cero."
        }), 400

    if service.price < 0:
        return jsonify({
            "error": "El precio no puede ser negativo."
        }), 400

    db.session.commit()

    return jsonify({
        "message": "Servicio actualizado correctamente.",
        "service": service.to_dict()
    }), 200


@service_bp.route("/<int:service_id>", methods=["DELETE"])
@role_required("admin")
def delete_service(service_id):
    service = Service.query.get(service_id)

    if not service:
        return jsonify({
            "error": "Servicio no encontrado."
        }), 404

    service.active = False
    db.session.commit()

    return jsonify({
        "message": "Servicio desactivado correctamente."
    }), 200