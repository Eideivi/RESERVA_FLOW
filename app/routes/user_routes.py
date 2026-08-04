from flask import Blueprint, request, jsonify
from sqlalchemy import or_

from app.models import User, Employee
from app.utils.decorators import role_required


user_bp = Blueprint("users", __name__)


@user_bp.route("", methods=["GET"])
@role_required("admin")
def get_users():
    search = request.args.get(
        "search",
        default="",
        type=str
    ).strip()

    role = request.args.get(
        "role",
        default="",
        type=str
    ).strip().lower()

    users = []

    if role in ("", "client"):
        client_query = User.query.filter_by(
            role="client"
        )

        if search:
            search_value = f"%{search}%"

            client_query = client_query.filter(
                or_(
                    User.full_name.ilike(search_value),
                    User.email.ilike(search_value)
                )
            )

        clients = client_query.order_by(
            User.full_name.asc()
        ).all()

        for client in clients:
            users.append({
                "id": f"client-{client.id}",
                "source_id": client.id,
                "full_name": client.full_name,
                "email": client.email,
                "phone": None,
                "role": "client",
                "active": True,
                "created_at": (
                    client.created_at.isoformat()
                    if client.created_at
                    else None
                )
            })

    if role in ("", "employee"):
        employee_query = Employee.query

        if search:
            search_value = f"%{search}%"

            employee_query = employee_query.filter(
                or_(
                    Employee.full_name.ilike(search_value),
                    Employee.email.ilike(search_value),
                    Employee.phone.ilike(search_value)
                )
            )

        employees = employee_query.order_by(
            Employee.full_name.asc()
        ).all()

        for employee in employees:
            users.append({
                "id": f"employee-{employee.id}",
                "source_id": employee.id,
                "full_name": employee.full_name,
                "email": employee.email,
                "phone": employee.phone,
                "role": "employee",
                "active": employee.active,
                "created_at": (
                    employee.created_at.isoformat()
                    if employee.created_at
                    else None
                )
            })

    users.sort(
        key=lambda item: (
            item["full_name"] or ""
        ).lower()
    )

    return jsonify({
        "users": users
    }), 200


@user_bp.route("/clients", methods=["GET"])
@role_required("admin")
def get_clients():
    search = request.args.get(
        "search",
        default="",
        type=str
    ).strip()

    query = User.query.filter_by(
        role="client"
    )

    if search:
        search_value = f"%{search}%"

        query = query.filter(
            or_(
                User.full_name.ilike(search_value),
                User.email.ilike(search_value)
            )
        )

    clients = query.order_by(
        User.full_name.asc()
    ).all()

    return jsonify({
        "clients": [
            client.to_dict()
            for client in clients
        ]
    }), 200