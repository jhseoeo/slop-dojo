package main

import (
	"fmt"
	"sync"
)

func recordBook(pages []string, record func(page string) string) []string {
	var wg sync.WaitGroup
	files := make([]string, len(pages))
	for i, page := range pages {
		wg.Go(func() {
			files[i] = record(page)
		})
	}
	wg.Wait()
	return files
}

func main() {
	pages := []string{"Once upon a time", "a fox met a crow", "The end"}
	files := recordBook(pages, func(page string) string {
		return fmt.Sprintf("voice-%d.mp3", len(page))
	})
	fmt.Println(len(files), "files")
}
