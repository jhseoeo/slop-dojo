from dataclasses import dataclass


@dataclass
class Phone:
    place: str


phone = Phone("Home")


def call_taxi(name: str, pickup: str | None = None) -> str:
    return f"{name} at {phone.place if pickup is None else pickup}"
