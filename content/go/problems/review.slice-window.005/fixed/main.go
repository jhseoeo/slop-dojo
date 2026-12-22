package main

import (
	"fmt"
	"maps"
	"slices"
)

type Result struct {
	Name   string `json:"name"`
	Median int    `json:"median"`
	Laps   []int  `json:"laps"`
}

func results(laps map[string][]int) []Result {
	out := []Result{}
	for _, name := range slices.Sorted(maps.Keys(laps)) {
		times := laps[name]
		if len(times) < 3 {
			continue
		}
		sorted := slices.Clone(times)
		slices.Sort(sorted)
		median := sorted[len(sorted)/2]
		out = append(out, Result{Name: name, Median: median, Laps: times})
	}
	return out
}

func main() {
	fmt.Println(results(map[string][]int{
		"mina": {62, 62, 65, 71},
		"joon": {70, 72, 75},
		"sora": {80, 81},
	}))
}
