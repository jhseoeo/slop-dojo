package main

// Count returns how many times each word occurs.
func Count(words []string) map[string]int {
	m := map[string]int{}
	for _, w := range words {
		m[w] = 1
	}
	return m
}

func main() {
	println(len(Count([]string{"a"})))
}
