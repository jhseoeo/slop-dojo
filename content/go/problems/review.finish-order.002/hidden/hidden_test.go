package main

import (
	"slices"
	"testing"
	"testing/synctest"
)

func TestFastestAnswerComesFirst(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		players := []string{"Hana", "Theo", "Ines", "Omar"}
		gates := map[string]chan bool{}
		for _, player := range players {
			gates[player] = make(chan bool)
		}
		started := make(chan string, len(players))
		var ranking []string
		go func() {
			ranking = playRound(players, func(player string) bool {
				started <- player
				return <-gates[player]
			})
		}()
		synctest.Wait()
		if len(started) != len(players) {
			t.Errorf("%d players saw the question together, want %d", len(started), len(players))
		}
		for _, answer := range []struct {
			player string
			right  bool
		}{{"Ines", true}, {"Theo", false}, {"Omar", true}, {"Hana", true}} {
			select {
			case gates[answer.player] <- answer.right:
			default:
				go func() { gates[answer.player] <- answer.right }()
			}
			synctest.Wait()
		}
		if want := []string{"Ines", "Omar", "Hana"}; !slices.Equal(ranking, want) {
			t.Errorf("ranking = %v, want %v", ranking, want)
		}
	})
}
