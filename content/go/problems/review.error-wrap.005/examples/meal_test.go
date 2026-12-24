package main

import (
	"fmt"
	"testing"
)

func TestMeal(t *testing.T) {
	seats := map[string]int{"hana": 1, "theo": 2, "rina": 3}
	guests, err := list([]string{"hana,pasta", "theo", "rina,curry"}, seats)
	fmt.Printf("> %d guests, error: %v\n", len(guests), err)
}
