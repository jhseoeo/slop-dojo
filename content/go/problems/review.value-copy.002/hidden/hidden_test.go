package main

import "testing"

func TestApplyUpdatePriceDrop(t *testing.T) {
	mug := Product{Name: "mug", Price: 12000, Stock: 3}
	if !applyUpdate(&mug, 9000, 3) {
		t.Error("applyUpdate(12000 -> 9000) = false, want true")
	}
	if mug.Price != 9000 {
		t.Errorf("price = %d, want 9000", mug.Price)
	}
}
