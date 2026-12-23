package main

import "testing"

func TestPaidIsSeenInTheList(t *testing.T) {
	parked := []Parking{{Plate: "12A3456"}, {Plate: "78B9012"}}
	p, ok := find(parked, "78B9012")
	if !ok {
		t.Fatal("car not found")
	}
	p.Paid = true
	if !parked[1].Paid {
		t.Errorf("the gate still sees an unpaid car: %v", parked)
	}
	if parked[0].Paid {
		t.Errorf("another car was marked as paid: %v", parked)
	}
}
