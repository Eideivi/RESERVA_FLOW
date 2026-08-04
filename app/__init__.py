from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager
from flask_mail import Mail
from flask_cors import CORS

from config import Config


db = SQLAlchemy()
jwt = JWTManager()
mail = Mail()


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    CORS(app)

    db.init_app(app)
    jwt.init_app(app)
    mail.init_app(app)

    from app import models

    from app.routes.auth_routes import auth_bp
    app.register_blueprint(
        auth_bp,
        url_prefix="/api/auth"
    )

    from app.routes.service_routes import service_bp
    app.register_blueprint(
        service_bp,
        url_prefix="/api/services"
    )

    from app.routes.employee_routes import employee_bp
    app.register_blueprint(
        employee_bp,
        url_prefix="/api/employees"
    )

    from app.routes.availability_routes import availability_bp
    app.register_blueprint(
        availability_bp,
        url_prefix="/api/availability"
    )

    from app.routes.reservation_routes import reservation_bp
    app.register_blueprint(
        reservation_bp,
        url_prefix="/api/reservations"
    )

    from app.routes.user_routes import user_bp
    app.register_blueprint(
        user_bp,
        url_prefix="/api/users"
    )

    return app