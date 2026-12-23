package main

import (
	"slices"
	"testing"
)

func deskWith(names ...string) *Desk {
	d := &Desk{}
	for _, name := range names {
		d.line.join(name)
	}
	return d
}

func TestPilotIsOnTheList(t *testing.T) {
	d := deskWith("mina", "joon", "sora")
	want := "red: mina, joon, sora, captain Han"
	if got := d.takeOff("red", 3, "captain Han"); got != want {
		t.Errorf("takeOff = %q, want %q", got, want)
	}
}

func TestSignShowsTheNextThree(t *testing.T) {
	d := deskWith("mina", "joon", "sora", "hana")
	want := "next: mina, joon, sora"
	if got := d.sign(); got != want {
		t.Errorf("sign = %q, want %q", got, want)
	}
}

func TestDriverGoesWhereItLanded(t *testing.T) {
	d := deskWith("mina", "joon")
	d.takeOff("red", 2, "captain Han")
	if got := d.pickUps(); len(got) != 0 {
		t.Errorf("pickUps before landing = %q, want none", got)
	}
	d.land("red", "Oak Farm")
	want := []string{"red at Oak Farm: 3 aboard"}
	if got := d.pickUps(); !slices.Equal(got, want) {
		t.Errorf("pickUps = %q, want %q", got, want)
	}
}
