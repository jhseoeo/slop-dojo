package main

import (
	"maps"
	"testing"
)

func TestWellsAllClean(t *testing.T) {
	germs := testWells([]string{"North", "Mill", "Church"}, func(string) int { return 0 })
	if want := map[string]int{"North": 0, "Mill": 0, "Church": 0}; !maps.Equal(germs, want) {
		t.Errorf("germs = %v, want %v", germs, want)
	}
}

func TestWellsOneWell(t *testing.T) {
	germs := testWells([]string{"North"}, func(string) int { return 40 })
	if want := map[string]int{"North": 40}; !maps.Equal(germs, want) {
		t.Errorf("germs = %v, want %v", germs, want)
	}
}
