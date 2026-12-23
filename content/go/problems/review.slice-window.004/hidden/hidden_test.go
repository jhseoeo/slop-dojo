package main

import (
	"slices"
	"testing"
)

func TestSplitTeamsAreIndependent(t *testing.T) {
	want := [][]string{{"mina", "joon"}, {"sora", "hana"}, {"theo", "yuna"}}
	for i := range len(want) - 1 {
		teams := splitTeams([]string{"mina", "joon", "sora", "hana", "theo", "yuna"}, 2)
		teams[i] = append(teams[i], "late")
		if got := teams[i+1]; !slices.Equal(got, want[i+1]) {
			t.Errorf("team %d = %v after adding to team %d, want %v", i+2, got, i+1, want[i+1])
		}
	}
}
