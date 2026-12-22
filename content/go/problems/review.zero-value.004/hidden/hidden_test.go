package main

import "testing"

func TestMoveBookingKeepsMemo(t *testing.T) {
	b := Booking{ID: 7, Name: "mina", Phone: "010-1234-5678", Day: "Fri", Table: "A1", Memo: "peanut allergy"}
	got, err := move(b, "Sat", []string{"A1"}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if got.Memo != "peanut allergy" {
		t.Errorf("Memo = %q, want %q", got.Memo, "peanut allergy")
	}
}
