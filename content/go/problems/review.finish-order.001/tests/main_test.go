package main

import (
	"slices"
	"testing"
)

func TestRecordBook(t *testing.T) {
	pages := []string{"One day", "it rained", "and stopped"}
	files := recordBook(pages, func(page string) string { return page + ".mp3" })
	want := []string{"One day.mp3", "it rained.mp3", "and stopped.mp3"}
	if len(files) != len(want) {
		t.Fatalf("got %d files, want %d", len(files), len(want))
	}
	for _, file := range want {
		if !slices.Contains(files, file) {
			t.Errorf("%s is missing", file)
		}
	}
}

func TestRecordEmptyBook(t *testing.T) {
	files := recordBook(nil, func(page string) string { return page + ".mp3" })
	if len(files) != 0 {
		t.Errorf("files = %v, want none", files)
	}
}
