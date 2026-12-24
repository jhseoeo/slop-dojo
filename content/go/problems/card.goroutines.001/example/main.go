package main

import (
	"fmt"
	"sync"
)

func main() {
	var wg sync.WaitGroup
	rinsed := make(chan string)

	wg.Go(func() {
		first := <-rinsed
		fmt.Println("pot is clean after", first)
	})
	wg.Go(func() {
		fmt.Println("cup is clean")
		rinsed <- "cup"
	})

	wg.Wait()
	fmt.Println("kitchen closed")
}
