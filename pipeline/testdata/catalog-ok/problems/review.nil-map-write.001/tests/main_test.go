package main

import "testing"

func TestCountWordsEmpty(t *testing.T) {
	if got := countWords(nil); len(got) != 0 {
		t.Errorf("countWords(nil) = %v, want an empty map", got)
	}
}
