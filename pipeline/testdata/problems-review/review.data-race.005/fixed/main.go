package main

import (
	"fmt"
	"sync"
)

func count(n int) int {
	total := 0
	var wg sync.WaitGroup
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			total++
		}()
	}
	wg.Wait()
	return total
}

func main() {
	fmt.Println(count(10))
}
