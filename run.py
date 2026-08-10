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


@app.cli.command("seed-demo")
def seed_demo():
    from app.seed_demo import seed_demo_data

    db.create_all()

    result = seed_demo_data()

    print("Datos de demostración creados correctamente.")
    print(f"Administrador: {result['admin_email']}")
    print(f"Cliente: {result['client_email']}")
    print(f"Empleados: {result['employees']}")
    print(f"Servicios: {result['services']}")
    print(
        "Disponibilidades: "
        f"{result['availabilities']}"
    )
    print(
        "Fecha de reserva de ejemplo: "
        f"{result['reservation_date']}"
    )


if __name__ == "__main__":
    app.run(debug=True)