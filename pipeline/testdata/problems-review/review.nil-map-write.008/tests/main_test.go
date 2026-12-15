package main

import "testing"

func TestMain(m *testing.M) {
	m.Run()
}

func TestCountWordsEmpty(t *testing.T) {
	if got := CountWords(nil); len(got) != 0 {
		t.Errorf("CountWords(nil) = %v, want an empty map", got)
	}
}
