package main

import (
	"fmt"
	"sync"
)

func raise(floors []string, build, lift func(floor string)) {
	var (
		wg    sync.WaitGroup
		crane sync.Mutex
	)
	for _, floor := range floors {
		wg.Go(func() {
			build(floor)
			crane.Lock()
			defer crane.Unlock()
			lift(floor)
		})
	}
	wg.Wait()
}

func main() {
	floors := []string{"first", "second", "roof"}
	build := func(string) {}
	lifted := 0
	raise(floors, build, func(string) { lifted++ })
	fmt.Println(lifted, "floors lifted")
}
