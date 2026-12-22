package main

import (
	"fmt"
	"sort"
)

func winners(names []string) []string {
	top := names[:3]
	sort.Slice(top, func(i, j int) bool { return top[i] < top[j] })
	return top
}

func main() {
	fmt.Println(winners([]string{"sora", "mina", "joon", "yuna"}))
}
