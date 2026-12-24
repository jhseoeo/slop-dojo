package main

import (
	"fmt"
	"sync"
)

func raise(floors []string, build, lift func(floor string)) {
	var wg sync.WaitGroup
	for _, floor := range floors {
		wg.Go(func() {
			build(floor)
		})
	}
	wg.Wait()
	for _, floor := range floors {
		lift(floor)
	}
}

func main() {
	floors := []string{"first", "second", "roof"}
	build := func(string) {}
	lifted := 0
	raise(floors, build, func(string) { lifted++ })
	fmt.Println(lifted, "floors lifted")
}
