packed = ["tent", "lamp"]
bag = packed
bag.append("rope")

print(packed)
print(bag is packed)

spare = list(packed)
spare.append("stove")

print(packed)
print(spare is packed)
