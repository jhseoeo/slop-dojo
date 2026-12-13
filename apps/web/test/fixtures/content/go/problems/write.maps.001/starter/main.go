package main

import "fmt"

// GroupByLen groups words by their length in bytes.
// Within a group, words keep their input order.
func GroupByLen(words []string) map[int][]string {
	// TODO
	return nil
}

func main() {
	fmt.Println(GroupByLen([]string{"go", "map", "is", "nil", "chan"}))
}
