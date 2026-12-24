package main

import "fmt"

type Count struct {
	Well  string
	Germs int
}

func testWells(wells []string, test func(well string) int) map[string]int {
	counts := make(chan Count)
	for _, well := range wells {
		go func() {
			counts <- Count{Well: well, Germs: test(well)}
		}()
	}

	germs := make(map[string]int)
	for range wells {
		count := <-counts
		germs[count.Well] = count.Germs
	}
	return germs
}

func main() {
	germs := testWells([]string{"North", "Mill"}, func(well string) int { return 0 })
	fmt.Println(len(germs), "wells tested")
}
