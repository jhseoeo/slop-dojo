package main

import "testing"

func TestPreview(t *testing.T) {
	orders := []Order{{ID: "A-1", Grade: "gold", Price: 20000}}
	got := preview(orders, map[string]int{"gold": 10})
	if len(got) != 1 {
		t.Fatalf("got %d orders, want 1", len(got))
	}
	if got[0].Price != 18000 || got[0].Discount != 2000 {
		t.Errorf("got %+v, want price 18000 and discount 2000", got[0])
	}
}
