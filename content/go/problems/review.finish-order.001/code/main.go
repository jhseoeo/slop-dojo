package main

import (
	"fmt"
	"sync"
)

func recordBook(pages []string, record func(page string) string) []string {
	var (
		wg    sync.WaitGroup
		mu    sync.Mutex
		files []string
	)
	for _, page := range pages {
		wg.Go(func() {
			file := record(page)
			mu.Lock()
			defer mu.Unlock()
			files = append(files, file)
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
