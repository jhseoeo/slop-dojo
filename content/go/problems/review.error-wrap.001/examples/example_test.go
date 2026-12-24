package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	w := &Wallet{Points: 2000}
	fmt.Println(">", nextPage(pay(w, "B-4", 3500)))
}
