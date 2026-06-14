from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash

from app import db
from app.models import User

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json()

    if not data:
        return jsonify({"error": "No se enviaron datos."}), 400

    full_name = data.get("full_name")
    email = data.get("email")
    password = data.get("password")
    role = data.get("role", "client")

    if not full_name or not email or not password:
        return jsonify({
            "error": "Nombre completo, email y contraseña son obligatorios."
        }), 400

    existing_user = User.query.filter_by(email=email).first()

    if existing_user:
        return jsonify({
            "error": "Ya existe un usuario registrado con este correo."
        }), 409

    password_hash = generate_password_hash(password, method="pbkdf2:sha256")

    new_user = User(
        full_name=full_name,
        email=email,
        password_hash=password_hash,
        role=role
    )

    db.session.add(new_user)
    db.session.commit()

    return jsonify({
        "message": "Usuario registrado correctamente.",
        "user": new_user.to_dict()
    }), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json()

    if not data:
        return jsonify({"error": "No se enviaron datos."}), 400

    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({
            "error": "Email y contraseña son obligatorios."
        }), 400

    user = User.query.filter_by(email=email).first()

    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({
            "error": "Credenciales inválidas."
        }), 401

    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={
            "role": user.role,
            "email": user.email
        }
    )

    return jsonify({
        "message": "Inicio de sesión exitoso.",
        "access_token": access_token,
        "user": user.to_dict()
    }), 200


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def get_current_user():
    current_user_id = get_jwt_identity()

    user = User.query.get(int(current_user_id))

    if not user:
        return jsonify({
            "error": "Usuario no encontrado."
        }), 404

    return jsonify({
        "user": user.to_dict()
    }), 200

@auth_bp.route("/me", methods=["PUT"])
@jwt_required()
def update_current_user():
    current_user_id = get_jwt_identity()

    user = User.query.get(int(current_user_id))

    if not user:
        return jsonify({
            "error": "Usuario no encontrado."
        }), 404

    data = request.get_json()

    if not data:
        return jsonify({
            "error": "No se enviaron datos."
        }), 400

    full_name = data.get("full_name")
    email = data.get("email")
    password = data.get("password")

    if email and email != user.email:
        existing_user = User.query.filter_by(email=email).first()

        if existing_user:
            return jsonify({
                "error": "Ya existe un usuario registrado con este correo."
            }), 409

        user.email = email

    if full_name:
        user.full_name = full_name

    if password:
        user.password_hash = generate_password_hash(
            password,
            method="pbkdf2:sha256"
        )

    db.session.commit()

    return jsonify({
        "message": "Información del usuario actualizada correctamente.",
        "user": user.to_dict()
    }), 200