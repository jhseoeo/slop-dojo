package main

import (
	"errors"
	"slices"
	"testing"
)

func newRoster() *Roster {
	return &Roster{Limit: 3, Days: map[string][]string{
		"mon": {"mina", "joon", "sora"},
		"tue": {"yuna"},
		"wed": {"hana", "jiho", "yuna"},
	}}
}

func TestMoveShift(t *testing.T) {
	r := newRoster()
	before, err := moveShift(r, "sora", "mon", "tue")
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"mina", "joon", "sora"}; !slices.Equal(before, want) {
		t.Errorf("before = %v, want %v", before, want)
	}
	if want := []string{"mina", "joon"}; !slices.Equal(r.Days["mon"], want) {
		t.Errorf("mon = %v, want %v", r.Days["mon"], want)
	}
	if want := []string{"yuna", "sora"}; !slices.Equal(r.Days["tue"], want) {
		t.Errorf("tue = %v, want %v", r.Days["tue"], want)
	}
}

func TestMoveShiftFull(t *testing.T) {
	r := newRoster()
	_, err := moveShift(r, "sora", "mon", "wed")
	if !errors.Is(err, ErrFull) {
		t.Errorf("err = %v, want ErrFull", err)
	}
	if want := []string{"hana", "jiho", "yuna"}; !slices.Equal(r.Days["wed"], want) {
		t.Errorf("wed = %v, want %v", r.Days["wed"], want)
	}
}

func TestMoveShiftNotWorking(t *testing.T) {
	r := newRoster()
	_, err := moveShift(r, "hana", "mon", "tue")
	if !errors.Is(err, ErrNotWorking) {
		t.Errorf("err = %v, want ErrNotWorking", err)
	}
}
