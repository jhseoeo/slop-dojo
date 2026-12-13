package main

import (
	"fmt"
	"maps"
	"slices"
)

func main() {
	stock := map[string]int{"apple": 3, "pear": 0}

	fmt.Println(stock["pear"], stock["grape"])

	_, ok := stock["pear"]
	fmt.Println("pear:", ok)
	_, ok = stock["grape"]
	fmt.Println("grape:", ok)

	var empty map[string]int
	fmt.Println(empty == nil, len(empty), empty["apple"])

	stock["grape"] = 7
	for _, k := range slices.Sorted(maps.Keys(stock)) {
		fmt.Println(k, stock[k])
	}
}
