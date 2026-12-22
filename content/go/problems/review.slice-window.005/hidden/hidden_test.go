package main

import (
	"encoding/json"
	"slices"
	"testing"
)

func TestResultsKeepsLapOrder(t *testing.T) {
	laps := map[string][]int{"mina": {71, 62, 69}}
	got := results(laps)
	if want := []int{71, 62, 69}; len(got) != 1 || !slices.Equal(got[0].Laps, want) || !slices.Equal(laps["mina"], want) {
		t.Errorf("results = %v, laps = %v, want laps in run order %v", got, laps, want)
	}
}

func TestResultsEmptyIsJSONArray(t *testing.T) {
	b, err := json.Marshal(results(map[string][]int{"sora": {80, 81}}))
	if err != nil {
		t.Fatal(err)
	}
	if string(b) != "[]" {
		t.Errorf("JSON = %s, want []", b)
	}
}
