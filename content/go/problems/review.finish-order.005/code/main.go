package main

import (
	"cmp"
	"fmt"
	"slices"
	"sync"
)

type Sign struct {
	Stop    string
	Battery int
}

func batteryRound(stops []string, check func(stop string) int) []Sign {
	var (
		wg    sync.WaitGroup
		mu    sync.Mutex
		signs []Sign
	)
	for _, stop := range stops {
		wg.Go(func() {
			sign := Sign{Stop: stop, Battery: check(stop)}
			mu.Lock()
			defer mu.Unlock()
			signs = append(signs, sign)
		})
	}
	wg.Wait()
	slices.SortFunc(signs, func(a, b Sign) int {
		return cmp.Or(cmp.Compare(a.Battery, b.Battery), cmp.Compare(a.Stop, b.Stop))
	})
	return signs
}

func main() {
	left := map[string]int{"Harbor": 60, "Museum": 5, "Stadium": 31}
	signs := batteryRound([]string{"Harbor", "Museum", "Stadium"}, func(stop string) int { return left[stop] })
	fmt.Println(signs)
}
