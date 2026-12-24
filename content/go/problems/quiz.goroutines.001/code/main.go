package main

import (
	"fmt"
	"sync"
)

func main() {
	snails := []string{"Dot", "Zip"}
	lanes := make([]string, len(snails))
	finish := make(chan string, len(snails))
	zipIn := make(chan bool)
	var wg sync.WaitGroup

	for i, snail := range snails {
		wg.Go(func() {
			if snail == "Dot" {
				<-zipIn
			}
			lanes[i] = snail
			finish <- snail
			if snail == "Zip" {
				zipIn <- true
			}
		})
	}
	wg.Wait()
	fmt.Println("lanes", lanes)
	fmt.Println("1st", <-finish)
	fmt.Println("2nd", <-finish)
}
