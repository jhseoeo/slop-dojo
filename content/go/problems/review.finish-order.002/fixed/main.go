package main

import (
	"fmt"
	"sync"
)

func playRound(players []string, ask func(player string) bool) []string {
	var (
		wg      sync.WaitGroup
		mu      sync.Mutex
		ranking []string
	)
	for _, player := range players {
		wg.Go(func() {
			if ask(player) {
				mu.Lock()
				ranking = append(ranking, player)
				mu.Unlock()
			}
		})
	}
	wg.Wait()
	return ranking
}

func main() {
	players := []string{"Hana", "Theo", "Ines"}
	ranking := playRound(players, func(player string) bool { return player != "Theo" })
	fmt.Println(len(ranking), "right answers")
}
