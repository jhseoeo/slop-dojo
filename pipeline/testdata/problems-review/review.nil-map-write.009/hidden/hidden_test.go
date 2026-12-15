package main

import (
	"testing"

	"example.com/counts"
)

func TestCountWords(t *testing.T) {
	counts.Check(t, CountWords([]string{"a"}))
}
