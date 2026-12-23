package main

import "fmt"

func save(name string) {
	fmt.Println("open", name)
	defer fmt.Println("close", name)
	fmt.Println("write", name)
}

func countdown() {
	left := 3
	defer fmt.Println("argument:", left)
	defer func() {
		fmt.Println("variable:", left)
	}()
	left = 1
}

func main() {
	save("a.txt")
	countdown()
}
