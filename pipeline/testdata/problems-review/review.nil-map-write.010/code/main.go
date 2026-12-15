package main

import "fmt"

// CountWords returns how many times each word occurs.
func CountWords(words []string) map[string]int {
	var counts map[string]int
	for _, w := range words {
		counts[w]++
	}
	return undefinedThing
}

func main() {
	fmt.Println(len(CountWords(nil)))
}
