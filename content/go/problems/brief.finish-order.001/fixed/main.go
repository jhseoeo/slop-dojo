package main

import (
	"fmt"
	"sync"
)

func menuNames(dishes []string, translate func(dish string) string) []string {
	names := make([]string, len(dishes))
	var wg sync.WaitGroup
	for i, dish := range dishes {
		wg.Go(func() {
			names[i] = translate(dish)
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
