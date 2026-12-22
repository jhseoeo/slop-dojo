package main

import (
	"errors"
	"testing"
)

func TestBookFirstFreeSeat(t *testing.T) {
	seats := []string{"mina", "", ""}
	if err := book(seats, "joon"); err != nil {
		t.Fatal(err)
	}
	if seats[1] != "joon" || seats[2] != "" {
		t.Errorf("seats = %q", seats)
	}
}

func TestBookFull(t *testing.T) {
	if err := book([]string{"mina"}, "joon"); !errors.Is(err, ErrFull) {
		t.Errorf("err = %v, want ErrFull", err)
	}
}

func TestSectionSize(t *testing.T) {
	if got := len(section(make([]string, 10), 2, 6)); got != 4 {
		t.Errorf("got %d seats, want 4", got)
	}
}
