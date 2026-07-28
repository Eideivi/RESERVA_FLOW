import os
from pathlib import Path

import firebase_admin
from firebase_admin import credentials, firestore


_db = None


def get_firestore():
    global _db

    if _db is not None:
        return _db

    try:
        firebase_admin.get_app()
    except ValueError:
        credentials_path = os.getenv("FIREBASE_CREDENTIALS_PATH")

        if not credentials_path:
            raise RuntimeError(
                "No se encontró FIREBASE_CREDENTIALS_PATH en el archivo .env"
            )

        credentials_file = Path(credentials_path)

        if not credentials_file.is_absolute():
            project_root = Path(__file__).resolve().parent.parent
            credentials_file = project_root / credentials_file

        if not credentials_file.exists():
            raise FileNotFoundError(
                f"No se encontró la credencial de Firebase: {credentials_file}"
            )

        firebase_credential = credentials.Certificate(
            str(credentials_file)
        )

        firebase_admin.initialize_app(firebase_credential)

    _db = firestore.client()
    return _db