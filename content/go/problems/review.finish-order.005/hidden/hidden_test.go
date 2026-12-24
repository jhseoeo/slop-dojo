package main

import (
	"slices"
	"testing"
	"testing/synctest"
)

func TestAnyReplyOrderGivesTheSameList(t *testing.T) {
	stops := []string{"Harbor", "Museum", "Stadium"}
	left := map[string]int{"Harbor": 60, "Museum": 5, "Stadium": 5}
	for _, replies := range [][]string{{"Harbor", "Museum", "Stadium"}, {"Stadium", "Museum", "Harbor"}, {"Museum", "Harbor", "Stadium"}} {
		synctest.Test(t, func(t *testing.T) {
			gates := map[string]chan bool{}
			for _, stop := range stops {
				gates[stop] = make(chan bool)
			}
			started := make(chan string, len(stops))
			var signs []Sign
			go func() {
				signs = batteryRound(stops, func(stop string) int {
					started <- stop
					<-gates[stop]
					return left[stop]
				})
			}()
			synctest.Wait()
			if len(started) != len(stops) {
				t.Errorf("%d signs were asked together, want %d", len(started), len(stops))
			}
			for _, stop := range replies {
				close(gates[stop])
				synctest.Wait()
			}
			if want := []Sign{{"Museum", 5}, {"Stadium", 5}, {"Harbor", 60}}; !slices.Equal(signs, want) {
				t.Errorf("replies %v: signs = %v, want %v", replies, signs, want)
			}
		})
	}
}
