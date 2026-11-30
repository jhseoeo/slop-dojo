package main

import "testing"

func TestCount(t *testing.T) {
	got := Count([]string{"a", "b", "a"})
	if got["a"] != 2 || got["b"] != 1 || len(got) != 2 {
		t.Fatalf("Count = %v", got)
	}
}

func TestCountEmpty(t *testing.T) {
	if got := Count(nil); got == nil || len(got) != 0 {
		t.Fatalf("Count(nil) = %v, want empty non-nil map", got)
	}
}

func ExampleCount() {
	Count(nil)
}
