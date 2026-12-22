package main

import "fmt"

func count(stock map[string]int, name string) int {
	n, ok := stock[name]
	if !ok {
		return -1
	}
	return n
}

func main() {
	fmt.Println(count(map[string]int{"apple": 3}, "apple"))
}
