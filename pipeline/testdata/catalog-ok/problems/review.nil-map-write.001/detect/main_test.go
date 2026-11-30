package main

import "testing"

func TestCountWords(t *testing.T) {
	got := countWords([]string{"go", "go", "map"})
	if got["go"] != 2 || got["map"] != 1 {
		t.Fatalf("got %v", got)
	}
}
