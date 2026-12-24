package main

import (
	"maps"
	"testing"
	"testing/synctest"
)

func TestEveryWellKeepsItsOwnCount(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		wells := []string{"North", "Mill", "Church"}
		counted := map[string]int{"North": 90, "Mill": 0, "Church": 7}
		gates := map[string]chan bool{}
		for _, well := range wells {
			gates[well] = make(chan bool)
		}
		started := make(chan string, len(wells))
		var germs map[string]int
		go func() {
			germs = testWells(wells, func(well string) int {
				started <- well
				<-gates[well]
				return counted[well]
			})
		}()
		synctest.Wait()
		if len(started) != len(wells) {
			t.Errorf("%d wells were tested together, want %d", len(started), len(wells))
		}
		for _, well := range []string{"Mill", "Church", "North"} {
			close(gates[well])
			synctest.Wait()
		}
		if !maps.Equal(germs, counted) {
			t.Errorf("germs = %v, want %v", germs, counted)
		}
	})
}
