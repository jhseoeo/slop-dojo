package main

import (
	"fmt"
	"testing"
)

func TestFind(t *testing.T) {
	seats := map[string]int{"hana": 1, "rina": 2}
	guests, err := list([]string{"hana,pasta", "rina,curry"}, seats)
	if err != nil {
		t.Fatal(err)
	}
	g := guests["hana"]
	fmt.Printf("> %s, %s, seat %d\n", g.Name, g.Meal, g.Seat)
}
