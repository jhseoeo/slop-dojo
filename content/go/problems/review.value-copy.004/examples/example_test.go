package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	passes := map[string]Pass{"r-4": {Left: 5}}
	for _, day := range []string{"2026-06-01", "2026-06-03"} {
		left, err := enter(passes, "r-4", day)
		if err != nil {
			t.Fatal(err)
		}
		fmt.Printf("> %d left\n", left)
	}
}
