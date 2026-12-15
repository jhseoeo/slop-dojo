package main

import "fmt"

// CountWords returns how many times each word occurs.
func CountWords(words []string) map[string]int {
	counts := make(map[string]int)
	for _, w := range words {
		counts[w] = 1
	}
	return counts
}

func main() {
	fmt.Println(len(CountWords(nil)))
}
