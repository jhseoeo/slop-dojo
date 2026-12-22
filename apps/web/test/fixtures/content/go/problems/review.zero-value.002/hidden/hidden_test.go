package main

import "testing"

func TestTotalMissing(t *testing.T) {
	if got := total(map[string]int{"apple": 3}, []string{"apple", "fig"}); got != 3 {
		t.Errorf("total = %d, want 3", got)
	}
}
