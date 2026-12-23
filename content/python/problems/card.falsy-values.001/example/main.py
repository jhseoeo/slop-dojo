def check(value: object) -> str:
    if value:
        return "true"
    return "false"


print(check(None))
print(check(0))
print(check(""))
print(check([]))
print(check([0]))
print(check("0"))
