package main

import (
	"fmt"
	"slices"
)

func winners(names []string) []string {
	top := slices.Clone(names[:3])
	slices.Sort(top)
	return top
}

func main() {
	fmt.Println(winners([]string{"sora", "mina", "joon", "yuna"}))
}
