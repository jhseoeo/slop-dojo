package main

import (
	"encoding/json"
	"fmt"
	"slices"
)

func shortest(minutes []int) int {
	slices.Sort(minutes)
	return minutes[0]
}

func main() {
	waits := []int{12, 5, 9}
	first := shortest(waits)
	var long []int
	for _, m := range waits {
		if m > 30 {
			long = append(long, m)
		}
	}
	data, err := json.Marshal(long)
	if err != nil {
		panic(err)
	}
	fmt.Println(first, waits, string(data))
}
