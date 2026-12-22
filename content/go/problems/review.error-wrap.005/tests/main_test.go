package main

import (
	"errors"
	"testing"
)

var seats = map[string]int{"mina": 1, "joon": 2, "sora": 3}

func TestGuestList(t *testing.T) {
	guests, err := guestList([]string{"mina,pasta"}, seats)
	if err != nil {
		t.Fatal(err)
	}
	if g := guests["mina"]; g == nil || *g != (Guest{Name: "mina", Meal: "pasta", Seat: 1}) {
		t.Errorf("mina = %v", g)
	}
}

func TestGuestListNames(t *testing.T) {
	guests, err := guestList([]string{"mina,pasta", "joon,curry", "sora,pasta"}, seats)
	if err != nil {
		t.Fatal(err)
	}
	for name := range seats {
		if guests[name] == nil {
			t.Errorf("%s is missing", name)
		}
	}
}

func TestGuestListDuplicate(t *testing.T) {
	_, err := guestList([]string{"mina,pasta", "joon,curry", "mina,curry"}, seats)
	if !errors.Is(err, ErrDuplicate) {
		t.Errorf("err = %v, want ErrDuplicate", err)
	}
}

func TestParseGuestNoMeal(t *testing.T) {
	if _, err := parseGuest("mina", seats); err == nil {
		t.Error("want an error for a line without a meal")
	}
}
