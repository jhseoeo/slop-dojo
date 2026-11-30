package main

import "fmt"

// Merge returns a new map holding a and b; on a shared key b's value wins.
func Merge(a, b map[string]int) map[string]int {
	out := make(map[string]int, len(a)+len(b))
	for k, v := range a {
		out[k] = v
	}
	for k, v := range b {
		out[k] = v
	}
	return out
}

func main() {
	fmt.Println(Merge(map[string]int{"x": 1}, map[string]int{"y": 2}))
}
