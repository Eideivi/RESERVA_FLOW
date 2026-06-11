from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.utils.decorators import role_required

from app import db
from app.models import Employee

employee_bp = Blueprint("employees", __name__)


@employee_bp.route("", methods=["POST"])
@role_required("admin")
def create_employee():
    data = request.get_json()

    if not data:
        return jsonify({"error": "No se enviaron datos."}), 400

    full_name = data.get("full_name")
    email = data.get("email")
    phone = data.get("phone")

    if not full_name:
        return jsonify({
            "error": "El nombre completo del empleado es obligatorio."
        }), 400

    if email:
        existing_employee = Employee.query.filter_by(email=email).first()

        if existing_employee:
            return jsonify({
                "error": "Ya existe un empleado registrado con este correo."
            }), 409

    new_employee = Employee(
        full_name=full_name,
        email=email,
        phone=phone
    )

    db.session.add(new_employee)
    db.session.commit()

    return jsonify({
        "message": "Empleado creado correctamente.",
        "employee": new_employee.to_dict()
    }), 201


@employee_bp.route("", methods=["GET"])
@jwt_required()
def get_employees():
    employees = Employee.query.filter_by(active=True).all()

    return jsonify({
        "employees": [employee.to_dict() for employee in employees]
    }), 200


@employee_bp.route("/<int:employee_id>", methods=["GET"])
@jwt_required()
def get_employee(employee_id):
    employee = Employee.query.get(employee_id)

    if not employee:
        return jsonify({
            "error": "Empleado no encontrado."
        }), 404

    return jsonify({
        "employee": employee.to_dict()
    }), 200


@employee_bp.route("/<int:employee_id>", methods=["PUT"])
@role_required("admin")
def update_employee(employee_id):
    employee = Employee.query.get(employee_id)

    if not employee:
        return jsonify({
            "error": "Empleado no encontrado."
        }), 404

    data = request.get_json()

    if not data:
        return jsonify({
            "error": "No se enviaron datos."
        }), 400

    new_email = data.get("email", employee.email)

    if new_email and new_email != employee.email:
        existing_employee = Employee.query.filter_by(email=new_email).first()

        if existing_employee:
            return jsonify({
                "error": "Ya existe otro empleado con este correo."
            }), 409

    employee.full_name = data.get("full_name", employee.full_name)
    employee.email = new_email
    employee.phone = data.get("phone", employee.phone)

    db.session.commit()

    return jsonify({
        "message": "Empleado actualizado correctamente.",
        "employee": employee.to_dict()
    }), 200


@employee_bp.route("/<int:employee_id>", methods=["DELETE"])
@role_required("admin")
def delete_employee(employee_id):
    employee = Employee.query.get(employee_id)

    if not employee:
        return jsonify({
            "error": "Empleado no encontrado."
        }), 404

    employee.active = False
    db.session.commit()

    return jsonify({
        "message": "Empleado desactivado correctamente."
    }), 200