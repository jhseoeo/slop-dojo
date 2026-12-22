package main

import (
	"fmt"
	"sort"
)

type Result struct {
	Name   string `json:"name"`
	Median int    `json:"median"`
	Laps   []int  `json:"laps"`
}

func results(laps map[string][]int) []Result {
	names := make([]string, 0, len(laps))
	for name := range laps {
		names = append(names, name)
	}
	sort.Strings(names)

	var out []Result
	for _, name := range names {
		times := laps[name]
		if len(times) < 3 {
			continue
		}
		sort.Ints(times)
		median := times[len(times)/2]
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
