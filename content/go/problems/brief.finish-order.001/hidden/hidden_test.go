package main

import (
	"slices"
	"testing"
	"testing/synctest"
)

func TestNamesLineUpWithThePrices(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		dishes := []string{"naengmyeon", "galbijjim", "bibimbap"}
		gates := map[string]chan bool{}
		for _, dish := range dishes {
			gates[dish] = make(chan bool)
		}
		started := make(chan string, len(dishes))
		var names []string
		go func() {
			names = menuNames(dishes, func(dish string) string {
				started <- dish
				<-gates[dish]
				return "hot " + dish
			})
		}()
		synctest.Wait()
		if len(started) != len(dishes) {
			t.Errorf("%d dishes were sent together, want %d", len(started), len(dishes))
		}
		for _, dish := range []string{"bibimbap", "naengmyeon", "galbijjim"} {
			close(gates[dish])
			synctest.Wait()
		}
		if want := []string{"hot naengmyeon", "hot galbijjim", "hot bibimbap"}; !slices.Equal(names, want) {
			t.Errorf("names = %v, want %v", names, want)
		}
	})
}
