package main

import (
	"strings"
	"testing"
)

func TestPay(t *testing.T) {
	w := Wallet{Points: 5000}
	if err := pay(&w, "A-17", 3000); err != nil {
		t.Fatal(err)
	}
	if w.Points != 2000 {
		t.Errorf("points = %d, want 2000", w.Points)
	}
}

func TestPayErrorHasOrderID(t *testing.T) {
	w := Wallet{Points: 100}
	err := pay(&w, "A-17", 3000)
	if err == nil || !strings.Contains(err.Error(), "A-17") {
		t.Errorf("pay error = %v, want the order ID in it", err)
	}
}

func TestNextPage(t *testing.T) {
	if got := nextPage(nil); got != "done" {
		t.Errorf("nextPage(nil) = %q, want done", got)
	}
	if got := nextPage(ErrNotEnough); got != "charge" {
		t.Errorf("nextPage(ErrNotEnough) = %q, want charge", got)
	}
	if got := nextPage(ErrLocked); got != "error" {
		t.Errorf("nextPage(ErrLocked) = %q, want error", got)
	}
}
