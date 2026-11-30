package main

import "fmt"

// Merge returns a new map holding a and b; on a shared key b's value wins.
func Merge(a, b map[string]int) map[string]int {
	return nil
}

func main() {
	fmt.Println(Merge(map[string]int{"x": 1}, map[string]int{"y": 2}))
}
