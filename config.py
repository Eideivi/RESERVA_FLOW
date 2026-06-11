import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "reservaflow-dev-key")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "reservaflow-jwt-dev-key")

    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "sqlite:///reservaflow.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False