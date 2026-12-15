package main

import "testing"

func TestCountActionsEmpty(t *testing.T) {
	if got := countActions(nil); len(got) != 0 {
		t.Errorf("countActions(nil) = %v, want an empty map", got)
	}
}
