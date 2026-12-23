from dataclasses import dataclass


@dataclass
class Phone:
    place: str


phone = Phone("Home")
HERE = phone.place


def call_taxi(name: str, pickup: str | None = None) -> str:
    return f"{name} at {HERE if pickup is None else pickup}"
