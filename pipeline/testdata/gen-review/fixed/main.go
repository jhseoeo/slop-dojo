package main

import "fmt"

// firstResult asks every backend at once and returns the fastest answer.
func firstResult(queries []string) string {
	ch := make(chan string, len(queries))
	for _, q := range queries {
		go func() {
			ch <- "result: " + q
		}()
	}
	return <-ch
}

func main() {
	fmt.Println(firstResult([]string{"a", "b", "c"}))
}
