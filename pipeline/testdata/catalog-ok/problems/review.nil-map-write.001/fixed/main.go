package main

import "fmt"

func countWords(words []string) map[string]int {
	counts := make(map[string]int)
	for _, w := range words {
		counts[w]++
	}
	return counts
}

func main() {
	fmt.Println(countWords([]string{"go", "go", "map"}))
}
