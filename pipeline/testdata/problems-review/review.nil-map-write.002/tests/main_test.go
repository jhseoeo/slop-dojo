package main

import "testing"

func TestCountWordsNil(t *testing.T) {
	if CountWords(nil) != nil {
		t.Error("want nil for no words")
	}
}
