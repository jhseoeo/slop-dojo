package main

import (
	"slices"
	"testing"
)

func TestWinners(t *testing.T) {
	got := winners([]string{"sora", "mina", "joon", "yuna"})
	if want := []string{"joon", "mina", "sora"}; !slices.Equal(got, want) {
		t.Errorf("winners = %v, want %v", got, want)
	}
}
