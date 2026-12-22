package main

import (
	"slices"
	"testing"
)

func TestWinnersKeepsOrder(t *testing.T) {
	names := []string{"sora", "mina", "joon", "yuna"}
	winners(names)
	if want := []string{"sora", "mina", "joon", "yuna"}; !slices.Equal(names, want) {
		t.Errorf("names = %v, want %v", names, want)
	}
}
