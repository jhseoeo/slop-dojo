package main

import "testing"

var table = map[string]int{"mina": 1, "joon": 2}

func TestGuestListKeepsEachGuest(t *testing.T) {
	guests, err := guestList([]string{"mina,pasta", "joon,curry"}, table)
	if err != nil {
		t.Fatal(err)
	}
	if got := *guests["mina"]; got != (Guest{Name: "mina", Meal: "pasta", Seat: 1}) {
		t.Errorf("mina = %+v", got)
	}
	guests["joon"].Seat = 9
	if got := guests["mina"].Seat; got != 1 {
		t.Errorf("mina's seat = %d after moving joon, want 1", got)
	}
}

func TestGuestListSkipsNoMeal(t *testing.T) {
	guests, err := guestList([]string{"joon", "mina,pasta"}, table)
	if err != nil {
		t.Fatal(err)
	}
	if len(guests) != 1 || guests["mina"] == nil {
		t.Errorf("guests = %v, want only mina", guests)
	}
}

func TestGuestListNoSeat(t *testing.T) {
	if _, err := guestList([]string{"mina,pasta", "yuna,curry"}, table); err == nil {
		t.Error("want an error for a guest who is not in the seat map")
	}
}
