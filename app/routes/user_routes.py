from flask import Blueprint, request, jsonify
from sqlalchemy import or_

from app.models import User
from app.utils.decorators import role_required


user_bp = Blueprint("users", __name__)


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