package main

import "fmt"

// GroupByLen groups words by their length in bytes.
// Within a group, words keep their input order.
func GroupByLen(words []string) map[int][]string {
	groups := make(map[int][]string)
	for _, w := range words {
		groups[len(w)] = append(groups[len(w)], w)
	}
	return groups
}

func main() {
	fmt.Println(GroupByLen([]string{"go", "map", "is", "nil", "chan"}))
}
