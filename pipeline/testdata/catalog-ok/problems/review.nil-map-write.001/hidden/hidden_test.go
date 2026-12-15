package main

import "testing"

func TestCountWords(t *testing.T) {
	got := countWords([]string{"go", "go", "map"})
	if got["go"] != 2 || got["map"] != 1 {
		t.Errorf("countWords = %v, want go:2 map:1", got)
	}
}
