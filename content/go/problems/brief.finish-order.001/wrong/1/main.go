package main

import (
	"fmt"
	"sync"
)

func menuNames(dishes []string, translate func(dish string) string) []string {
	var (
		wg    sync.WaitGroup
		mu    sync.Mutex
		names []string
	)
	for _, dish := range dishes {
		wg.Go(func() {
			name := translate(dish)
			mu.Lock()
			defer mu.Unlock()
			names = append(names, name)
		})
	}
	wg.Wait()
	return names
}

func main() {
	english := map[string]string{"naengmyeon": "cold noodles", "galbijjim": "braised ribs"}
	names := menuNames([]string{"naengmyeon", "galbijjim"}, func(dish string) string { return english[dish] })
	fmt.Println(len(names), "dishes")
}
