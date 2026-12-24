package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	lamp := Product{Name: "lamp", Price: 30000, Stock: 5}
	fmt.Println(">", applyUpdate(&lamp, 25000, 5))
}
