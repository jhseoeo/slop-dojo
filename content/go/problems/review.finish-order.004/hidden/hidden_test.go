package main

import (
	"slices"
	"testing"
	"testing/synctest"
)

func TestFloorsGoUpFromTheGround(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		floors := []string{"first", "second", "roof"}
		gates := map[string]chan bool{}
		for _, floor := range floors {
			gates[floor] = make(chan bool)
		}
		started := make(chan string, len(floors))
		crane := make(chan bool, 1)
		var lifted []string
		go raise(floors, func(floor string) {
			started <- floor
			<-gates[floor]
		}, func(floor string) {
			select {
			case crane <- true:
			default:
				t.Error("two floors were on the crane at once")
				return
			}
			lifted = append(lifted, floor)
			<-crane
		})
		synctest.Wait()
		if len(started) != len(floors) {
			t.Errorf("%d floors were built together, want %d", len(started), len(floors))
		}
		for _, floor := range []string{"roof", "first", "second"} {
			close(gates[floor])
			synctest.Wait()
		}
		if !slices.Equal(lifted, floors) {
			t.Errorf("lifted %v, want %v", lifted, floors)
		}
	})
}
