package main

import "fmt"

func main() {
	ages := map[string]int{"mina": 30}
	ages["joon"] = 25
	fmt.Println(len(ages))

	v, ok := ages["none"]
	fmt.Println(v, ok)
}
