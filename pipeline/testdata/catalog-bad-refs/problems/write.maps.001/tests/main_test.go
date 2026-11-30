package main

import "testing"

func TestMergeCombinesKeys(t *testing.T) {
	got := Merge(map[string]int{"x": 1}, map[string]int{"y": 2})
	if len(got) != 2 || got["x"] != 1 || got["y"] != 2 {
		t.Fatalf("got %v", got)
	}
}

func TestMergePrefersB(t *testing.T) {
	got := Merge(map[string]int{"x": 1}, map[string]int{"x": 9})
	if got["x"] != 9 {
		t.Fatalf("got %v", got)
	}
}

func TestMergeEmpty(t *testing.T) {
	got := Merge(nil, nil)
	if got == nil || len(got) != 0 {
		t.Fatalf("got %#v", got)
	}
}
