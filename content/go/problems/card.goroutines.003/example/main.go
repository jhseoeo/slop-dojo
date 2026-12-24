package main

import "fmt"

type Washed struct {
	Dish    string
	Minutes int
}

func main() {
	results := make(chan Washed, 2)
	cupDone := make(chan bool)

	go func() {
		<-cupDone
		results <- Washed{Dish: "pot", Minutes: 9}
	}()
	go func() {
		results <- Washed{Dish: "cup", Minutes: 1}
		cupDone <- true
	}()

	for _, dish := range []string{"pot", "cup"} {
		got := <-results
		fmt.Printf("asked %s, got %s %d\n", dish, got.Dish, got.Minutes)
	}
}
