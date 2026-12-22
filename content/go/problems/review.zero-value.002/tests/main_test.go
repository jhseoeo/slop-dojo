package main

import (
	"maps"
	"testing"
)

func TestDailyHighs(t *testing.T) {
	got := dailyHighs([]Reading{
		{Station: "harbor", Celsius: 4.5},
		{Station: "airport", Celsius: -3.0},
		{Station: "harbor", Celsius: 7.2},
		{Station: "airport", Celsius: 2.1},
		{Station: "harbor", Celsius: 5.8},
	})
	want := map[string]float64{"harbor": 7.2, "airport": 2.1}
	if !maps.Equal(got, want) {
		t.Errorf("dailyHighs = %v, want %v", got, want)
	}
}

func TestDailyHighsNoReadings(t *testing.T) {
	if got := dailyHighs(nil); len(got) != 0 {
		t.Errorf("dailyHighs(nil) = %v, want an empty map", got)
	}
}
