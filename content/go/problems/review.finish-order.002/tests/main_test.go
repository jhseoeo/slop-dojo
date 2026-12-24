package main

import (
	"slices"
	"testing"
)

func TestPlayRound(t *testing.T) {
	ranking := playRound([]string{"Hana", "Theo", "Ines"}, func(player string) bool { return player == "Theo" })
	if want := []string{"Theo"}; !slices.Equal(ranking, want) {
		t.Errorf("ranking = %v, want %v", ranking, want)
	}
}

func TestPlayRoundNobodyRight(t *testing.T) {
	ranking := playRound([]string{"Hana", "Theo"}, func(string) bool { return false })
	if len(ranking) != 0 {
		t.Errorf("ranking = %v, want nobody", ranking)
	}
}
