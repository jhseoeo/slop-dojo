package main

import "testing"

func TestCount(t *testing.T) {
	if got := count(map[string]int{"apple": 3}, "apple"); got != 3 {
		t.Errorf("count = %d, want 3", got)
	}
}
