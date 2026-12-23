package main

import (
	"slices"
	"testing"
)

func TestNobodyInLineIsLost(t *testing.T) {
	d := &Desk{}
	for _, name := range []string{"mina", "joon", "sora", "hana", "theo", "yuna", "dani"} {
		d.line.join(name)
	}
	steps := []struct{ got, want string }{
		{d.takeOff("red", 3, "captain Han"), "red: mina, joon, sora, captain Han"},
		{d.sign(), "next: hana, theo, yuna"},
		{d.takeOff("blue", 2, "captain Seo"), "blue: hana, theo, captain Seo"},
		{d.sign(), "next: yuna, dani"},
		{d.takeOff("red", 4, "captain Han"), "red: yuna, dani, captain Han"},
	}
	for i, s := range steps {
		if s.got != s.want {
			t.Errorf("step %d = %q, want %q", i+1, s.got, s.want)
		}
	}
	d.land("blue", "Oak Farm")
	want := []string{"blue at Oak Farm: 3 aboard"}
	if got := d.pickUps(); !slices.Equal(got, want) {
		t.Errorf("pickUps = %q, want %q", got, want)
	}
	var lists []string
	for _, f := range d.flights {
		lists = append(lists, f.list())
	}
	wantLists := []string{steps[0].want, steps[2].want, steps[4].want}
	if !slices.Equal(lists, wantLists) {
		t.Errorf("lists = %q, want %q", lists, wantLists)
	}
}
