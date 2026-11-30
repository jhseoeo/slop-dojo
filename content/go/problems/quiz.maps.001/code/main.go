package main

import (
	"fmt"
	"strings"
)

func main() {
	stock := map[string]int{}
	for _, item := range strings.Fields("apple pear apple fig") {
		stock[item]++
	}
	stock["fig"]--

	_, hasFig := stock["fig"]
	_, hasKiwi := stock["kiwi"]
	fmt.Println(len(stock), stock["fig"], hasFig, stock["kiwi"], hasKiwi)
}
