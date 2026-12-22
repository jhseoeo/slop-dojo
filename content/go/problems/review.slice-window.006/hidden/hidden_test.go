package main

import (
	"errors"
	"slices"
	"testing"
)

func TestBookingShowsInHall(t *testing.T) {
	hall := make([]string, 6)
	left, right := section(hall, 0, 3), section(hall, 3, 6)
	for _, b := range []struct {
		seats []string
		name  string
	}{{right, "joon"}, {left, "mina"}, {right, "sora"}} {
		if err := book(b.seats, b.name); err != nil {
			t.Fatal(err)
		}
	}
	if want := []string{"mina", "", "", "joon", "sora", ""}; !slices.Equal(hall, want) {
		t.Errorf("hall = %q, want %q", hall, want)
	}
}

func TestFullSectionLeavesOthersAlone(t *testing.T) {
	hall := []string{"a", "b", "", ""}
	if err := book(section(hall, 0, 2), "mina"); !errors.Is(err, ErrFull) {
		t.Errorf("err = %v, want ErrFull", err)
	}
	if want := []string{"a", "b", "", ""}; !slices.Equal(hall, want) {
		t.Errorf("hall = %q, want %q", hall, want)
	}
}

func TestBookingAfterHallChanges(t *testing.T) {
	hall := make([]string, 3)
	window := section(hall, 0, 3)
	hall[0] = "vip"
	if err := book(window, "mina"); err != nil {
		t.Fatal(err)
	}
	if want := []string{"vip", "mina", ""}; !slices.Equal(hall, want) {
		t.Errorf("hall = %q, want %q", hall, want)
	}
}
