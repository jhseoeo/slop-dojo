package main

import "testing"

func TestEnterSavesVisit(t *testing.T) {
	passes := map[string]Pass{"m-17": {Left: 10}}
	enter(passes, "m-17", "2026-03-02")
	left, err := enter(passes, "m-17", "2026-03-04")
	if err != nil {
		t.Fatal(err)
	}
	if left != 8 {
		t.Errorf("left after two visits = %d, want 8", left)
	}
	if got := passes["m-17"].LastVisit; got != "2026-03-04" {
		t.Errorf("LastVisit = %q, want %q", got, "2026-03-04")
	}
}
