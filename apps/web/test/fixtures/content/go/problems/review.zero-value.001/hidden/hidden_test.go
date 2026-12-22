package main

import "testing"

func TestCountSoldOut(t *testing.T) {
	if got := count(map[string]int{"apple": 0}, "apple"); got != 0 {
		t.Errorf("count = %d, want 0", got)
	}
}
