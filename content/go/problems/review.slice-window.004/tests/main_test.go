package main

import (
	"slices"
	"testing"
)

func TestSplitTeams(t *testing.T) {
	got := splitTeams([]string{"mina", "joon", "sora", "hana", "theo"}, 2)
	want := [][]string{{"mina", "joon"}, {"sora", "hana"}, {"theo"}}
	if !slices.EqualFunc(got, want, slices.Equal[[]string]) {
		t.Errorf("splitTeams = %v, want %v", got, want)
	}
}

func TestSplitTeamsNoNames(t *testing.T) {
	if got := splitTeams(nil, 3); len(got) != 0 {
		t.Errorf("splitTeams(nil, 3) = %v, want no teams", got)
	}
}
