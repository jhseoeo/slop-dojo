package main

import "fmt"

func testWells(wells []string, test func(well string) int) map[string]int {
	counts := make(chan int)
	for _, well := range wells {
		go func() {
			counts <- test(well)
		}()
	}

	germs := make(map[string]int)
	for _, well := range wells {
		germs[well] = <-counts
	}
	return germs
}

func main() {
	germs := testWells([]string{"North", "Mill"}, func(well string) int { return 0 })
	fmt.Println(len(germs), "wells tested")
}
