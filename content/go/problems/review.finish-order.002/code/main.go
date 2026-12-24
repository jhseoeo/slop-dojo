package main

import (
	"fmt"
	"sync"
)

func playRound(players []string, ask func(player string) bool) []string {
	right := make([]bool, len(players))
	var wg sync.WaitGroup
	for i, player := range players {
		wg.Go(func() {
			right[i] = ask(player)
		})
	}
	wg.Wait()

	var ranking []string
	for i, player := range players {
		if !right[i] {
			continue
		}
		ranking = append(ranking, player)
	}
	return ranking
}

func main() {
	players := []string{"Hana", "Theo", "Ines"}
	ranking := playRound(players, func(player string) bool { return player != "Theo" })
	fmt.Println(len(ranking), "right answers")
}
