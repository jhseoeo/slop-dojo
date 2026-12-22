package main

import "fmt"

func clean(rooms []string) int {
	cleaned := 0
	defer fmt.Println("cleaned", cleaned)
	for _, room := range rooms {
		fmt.Println("light on", room)
		defer fmt.Println("light off", room)
		cleaned++
	}
	return cleaned
}

func main() {
	total := clean([]string{"101", "102"})
	fmt.Println("total", total)
}
