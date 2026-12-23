package main

import "testing"

func TestFind(t *testing.T) {
	parked := []Parking{{Plate: "12A3456", Entered: "09:10"}, {Plate: "78B9012", Entered: "10:25", Paid: true}}
	p, ok := find(parked, "78B9012")
	if !ok || p.Entered != "10:25" || !p.Paid {
		t.Errorf("find(78B9012) = %v, %v", p, ok)
	}
	if _, ok := find(parked, "00X0000"); ok {
		t.Error("find(00X0000) found a car that is not parked")
	}
}
