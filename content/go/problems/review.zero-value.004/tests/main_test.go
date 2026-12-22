package main

import (
	"errors"
	"testing"
)

func TestMoveBooking(t *testing.T) {
	b := Booking{ID: 7, Name: "mina", Phone: "010-1234-5678", Day: "Fri", Table: "A1"}
	got, err := move(b, "Sat", []string{"A1", "A2", "B1"}, []string{"A1"})
	if err != nil {
		t.Fatal(err)
	}
	want := Booking{ID: 7, Name: "mina", Phone: "010-1234-5678", Day: "Sat", Table: "A2"}
	if got != want {
		t.Errorf("move = %+v, want %+v", got, want)
	}
}

func TestMoveBookingFull(t *testing.T) {
	b := Booking{ID: 7, Name: "mina", Day: "Fri", Table: "A1"}
	got, err := move(b, "Sat", []string{"A1", "A2"}, []string{"A2", "A1"})
	if !errors.Is(err, ErrFull) {
		t.Errorf("err = %v, want ErrFull", err)
	}
	if got != b {
		t.Errorf("booking = %+v, want %+v", got, b)
	}
}
