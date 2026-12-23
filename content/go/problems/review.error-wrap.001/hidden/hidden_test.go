package main

import "testing"

func TestNextPageAfterShortPayment(t *testing.T) {
	w := Wallet{Points: 100}
	if got := nextPage(pay(&w, "A-17", 3000)); got != "charge" {
		t.Errorf("page after a short payment = %q, want charge", got)
	}
}

func TestNextPageAfterLockedPayment(t *testing.T) {
	w := Wallet{Points: 5000, Locked: true}
	if got := nextPage(pay(&w, "A-17", 3000)); got != "error" {
		t.Errorf("page after paying from a locked wallet = %q, want error", got)
	}
}
