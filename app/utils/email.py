from flask_mail import Message
from app import mail


def send_reservation_confirmation(reservation):
    client_email = reservation.client.email

    if not client_email:
        return False

    subject = "Confirmacion de reserva - ReservaFlow"

    body = f"""
Hola {reservation.client.full_name},

Tu reserva fue creada correctamente.

Detalles de la reserva:

Servicio: {reservation.service.name}
Empleado: {reservation.employee.full_name}
Fecha: {reservation.reservation_date}
Hora: {reservation.start_time.strftime("%H:%M")} - {reservation.end_time.strftime("%H:%M")}
Estado: {reservation.status}

Gracias por usar ReservaFlow.
"""

    message = Message(
        subject=subject,
        recipients=[client_email],
        body=body
    )

    message.charset = "utf-8"

    mail.send(message)
    return True