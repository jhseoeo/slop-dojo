package main

import "testing"

func TestCountWords(t *testing.T) {
	got := CountWords([]string{"a", "b", "a"})
	if got["a"] != 2 || got["b"] != 1 {
		t.Errorf("CountWords = %v, want a:2 b:1", got)
	}
}
