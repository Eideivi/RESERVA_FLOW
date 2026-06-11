from app import create_app, db

app = create_app()


@app.route("/")
def home():
    return {
        "message": "ReservaFlow API funcionando correctamente"
    }


@app.cli.command("init-db")
def init_db():
    db.create_all()
    print("Base de datos creada correctamente.")


if __name__ == "__main__":
    app.run(debug=True)