package main

import (
	"slices"
	"testing"
)

func TestBatteryRound(t *testing.T) {
	left := map[string]int{"Harbor": 60, "Museum": 5, "Stadium": 31}
	signs := batteryRound([]string{"Harbor", "Museum", "Stadium"}, func(stop string) int { return left[stop] })
	if want := []Sign{{"Museum", 5}, {"Stadium", 31}, {"Harbor", 60}}; !slices.Equal(signs, want) {
		t.Errorf("signs = %v, want %v", signs, want)
	}
}
