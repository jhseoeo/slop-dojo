package main

import "testing"

func TestKeepsUserZero(t *testing.T) {
	got := mergeSettings(map[string]int{"retries": 3}, map[string]int{"retries": 0})
	if got["retries"] != 0 {
		t.Errorf("retries = %d, want the 0 the user set", got["retries"])
	}
}
