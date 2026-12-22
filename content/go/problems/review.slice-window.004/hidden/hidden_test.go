package main

import (
	"slices"
	"testing"
)

func TestSplitTeamsAreIndependent(t *testing.T) {
	teams := splitTeams([]string{"mina", "joon", "sora", "hana"}, 2)
	teams[0] = append(teams[0], "late")
	if want := []string{"sora", "hana"}; !slices.Equal(teams[1], want) {
		t.Errorf("team 2 = %v after adding to team 1, want %v", teams[1], want)
	}
}
