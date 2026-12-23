from dataclasses import dataclass


@dataclass
class Phone:
    place: str


phone = Phone("Home")


def call_taxi(name: str, pickup: str = phone.place) -> str:
    return f"{name} at {pickup}"
