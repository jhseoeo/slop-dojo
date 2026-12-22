package main

import "testing"

func TestNextPageAfterShortPayment(t *testing.T) {
	w := Wallet{Points: 100}
	if got := nextPage(pay(&w, "A-17", 3000)); got != "charge" {
		t.Errorf("page after a short payment = %q, want charge", got)
	}
}
