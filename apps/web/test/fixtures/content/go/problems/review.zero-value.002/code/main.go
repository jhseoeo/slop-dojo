package main

import "fmt"

func total(stock map[string]int, names []string) int {
	sum := 0
	for _, name := range names {
		sum += stock[name]
	}
	return sum
}

func main() {
	fmt.Println(total(map[string]int{"apple": 3}, []string{"apple", "pear"}))
}
