from datetime import datetime, timedelta

from app.models import Availability, Reservation


ACTIVE_RESERVATION_STATUSES = ["pending", "confirmed"]


def parse_date(value):
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


def parse_time(value):
    try:
        return datetime.strptime(value, "%H:%M").time()
    except (TypeError, ValueError):
        return None


def calculate_end_time(start_time, duration_minutes):
    start_datetime = datetime.combine(datetime.today(), start_time)

    end_datetime = start_datetime + timedelta(
        minutes=duration_minutes
    )

    return end_datetime.time()


def get_system_day_of_week(reservation_date):
    """
    Python:
    lunes=0, martes=1, ..., domingo=6

    ReservaFlow:
    domingo=0, lunes=1, ..., sábado=6
    """
    return (reservation_date.weekday() + 1) % 7


def get_employee_availability(employee_id, reservation_date):
    day_of_week = get_system_day_of_week(reservation_date)

    return Availability.query.filter_by(
        employee_id=employee_id,
        day_of_week=day_of_week,
        active=True
    ).first()


def is_inside_availability(
    employee_id,
    reservation_date,
    start_time,
    end_time
):
    availability = get_employee_availability(
        employee_id,
        reservation_date
    )

    if not availability:
        return False

    return (
        availability.start_time <= start_time
        and end_time <= availability.end_time
    )


def has_time_conflict(
    employee_id,
    reservation_date,
    start_time,
    end_time
):
    reservations = Reservation.query.filter(
        Reservation.employee_id == employee_id,
        Reservation.reservation_date == reservation_date,
        Reservation.status.in_(ACTIVE_RESERVATION_STATUSES)
    ).all()

    for reservation in reservations:
        overlaps = (
            start_time < reservation.end_time
            and end_time > reservation.start_time
        )

        if overlaps:
            return True

    return False


def generate_available_slots(
    employee_id,
    reservation_date,
    duration_minutes,
    interval_minutes=30
):
    availability = get_employee_availability(
        employee_id,
        reservation_date
    )

    if not availability:
        return []

    existing_reservations = Reservation.query.filter(
        Reservation.employee_id == employee_id,
        Reservation.reservation_date == reservation_date,
        Reservation.status.in_(ACTIVE_RESERVATION_STATUSES)
    ).all()

    current_datetime = datetime.combine(
        reservation_date,
        availability.start_time
    )

    availability_end = datetime.combine(
        reservation_date,
        availability.end_time
    )

    now = datetime.now()
    available_slots = []

    while current_datetime + timedelta(
        minutes=duration_minutes
    ) <= availability_end:

        slot_end_datetime = current_datetime + timedelta(
            minutes=duration_minutes
        )

        slot_start = current_datetime.time()
        slot_end = slot_end_datetime.time()

        is_past_slot = (
            reservation_date == now.date()
            and current_datetime <= now
        )

        has_conflict = any(
            slot_start < reservation.end_time
            and slot_end > reservation.start_time
            for reservation in existing_reservations
        )

        if not is_past_slot and not has_conflict:
            available_slots.append(
                current_datetime.strftime("%H:%M")
            )

        current_datetime += timedelta(
            minutes=interval_minutes
        )

    return available_slots