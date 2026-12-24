package main

import (
	"fmt"
	"sync"
)

func main() {
	dishes := []string{"pot", "cup"}
	slots := make([]string, len(dishes))
	var done []string
	var mu sync.Mutex
	var wg sync.WaitGroup
	cupDone := make(chan bool)

	for i, dish := range dishes {
		wg.Go(func() {
			if dish == "pot" {
				<-cupDone
			}
			mu.Lock()
			done = append(done, dish)
			mu.Unlock()
			slots[i] = dish
			if dish == "cup" {
				cupDone <- true
			}
		})
	}
	wg.Wait()
	fmt.Println("done:", done)
	fmt.Println("slots:", slots)
}
