package main

import "fmt"

func local() int {
	n := 10
	defer func() { n = 0 }()
	return n
}

func named() (n int) {
	n = 10
	defer func() { n = 0 }()
	return n
}

func inner() {
	size := 0
	defer func() { fmt.Println("outer size:", size) }()
	if size := len("a.txt"); size > 0 {
		fmt.Println("inner size:", size)
	}
}

func main() {
	fmt.Println(local(), named())
	inner()
}
