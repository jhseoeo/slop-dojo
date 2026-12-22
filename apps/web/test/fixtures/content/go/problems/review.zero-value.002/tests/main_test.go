package main

import "testing"

func TestTotal(t *testing.T) {
	if got := total(map[string]int{"apple": 3, "pear": 2}, []string{"apple", "pear"}); got != 5 {
		t.Errorf("total = %d, want 5", got)
	}
}
