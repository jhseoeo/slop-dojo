package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	d := &Desk{}
	for _, name := range []string{"mina", "joon", "sora", "hana", "theo", "yuna", "dani"} {
		d.line.join(name)
	}
	fmt.Println(">", d.sign())
	fmt.Println(">", d.takeOff("red", 3, "captain Han"))
	fmt.Println(">", d.sign())
}
