package main

import (
	"slices"
	"testing"
)

func week() *Roster {
	return &Roster{Limit: 3, Days: map[string][]string{
		"mon": {"mina", "joon", "sora"},
		"tue": {"yuna"},
		"wed": {"hana", "jiho", "yuna"},
	}}
}

func TestMoveShiftFullKeepsRoster(t *testing.T) {
	r := week()
	if _, err := moveShift(r, "sora", "mon", "wed"); err == nil {
		t.Fatal("want an error for a full day")
	}
	if want := []string{"mina", "joon", "sora"}; !slices.Equal(r.Days["mon"], want) {
		t.Errorf("mon after a failed move = %v, want %v", r.Days["mon"], want)
	}
}

func TestMoveShiftReturnsOldList(t *testing.T) {
	r := week()
	before, err := moveShift(r, "mina", "mon", "tue")
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"mina", "joon", "sora"}; !slices.Equal(before, want) {
		t.Errorf("before = %v, want %v", before, want)
	}
}
