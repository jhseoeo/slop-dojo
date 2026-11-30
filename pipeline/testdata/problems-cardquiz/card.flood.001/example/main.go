package main

import (
	"fmt"
	"strings"
)

func main() {
	line := strings.Repeat("x", 99)
	for i := 0; i < 1000; i++ {
		fmt.Println(line)
	}
}
