package main

import (
	"slices"
	"testing"
)

func TestRaiseLiftsEveryFloor(t *testing.T) {
	var lifted []string
	raise([]string{"first", "second", "roof"}, func(string) {}, func(floor string) {
		lifted = append(lifted, floor)
	})
	slices.Sort(lifted)
	if want := []string{"first", "roof", "second"}; !slices.Equal(lifted, want) {
		t.Errorf("lifted %v, want %v", lifted, want)
	}
}
