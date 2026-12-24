package main

import (
	"slices"
	"testing"
	"testing/synctest"
)

func TestFilesFollowThePages(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		pages := []string{"one", "two", "three"}
		gates := map[string]chan bool{}
		for _, page := range pages {
			gates[page] = make(chan bool)
		}
		started := make(chan string, len(pages))
		var files []string
		go func() {
			files = recordBook(pages, func(page string) string {
				started <- page
				<-gates[page]
				return page + ".mp3"
			})
		}()
		synctest.Wait()
		if len(started) != len(pages) {
			t.Errorf("%d pages started together, want %d", len(started), len(pages))
		}
		for _, page := range []string{"three", "one", "two"} {
			close(gates[page])
			synctest.Wait()
		}
		if want := []string{"one.mp3", "two.mp3", "three.mp3"}; !slices.Equal(files, want) {
			t.Errorf("files = %v, want %v", files, want)
		}
	})
}
