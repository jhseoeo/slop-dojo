from dataclasses import dataclass


@dataclass
class Person:
    phone: str
    name: str
    note: str = ""
