package main

import (
	"maps"
	"testing"
)

func TestDailyHighsBelowZero(t *testing.T) {
	got := dailyHighs([]Reading{
		{Station: "summit", Celsius: -12.4},
		{Station: "ridge", Celsius: 0},
		{Station: "valley", Celsius: 3.1},
		{Station: "summit", Celsius: -8.9},
		{Station: "ridge", Celsius: -3.5},
		{Station: "valley", Celsius: -2.2},
	})
	want := map[string]float64{"summit": -8.9, "ridge": 0, "valley": 3.1}
	if !maps.Equal(got, want) {
		t.Errorf("dailyHighs = %v, want %v", got, want)
	}
}
