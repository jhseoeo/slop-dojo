package main

import "testing"

func TestApplyUpdate(t *testing.T) {
	mug := Product{Name: "mug", Price: 12000, Stock: 3}
	if applyUpdate(&mug, 13000, 20) {
		t.Error("applyUpdate reported a price drop for a higher price")
	}
	want := Product{Name: "mug", Price: 13000, Stock: 20}
	if mug != want {
		t.Errorf("product = %+v, want %+v", mug, want)
	}
}

func TestApplyUpdateStockOnly(t *testing.T) {
	mug := Product{Name: "mug", Price: 12000, Stock: 3}
	if applyUpdate(&mug, 12000, 0) {
		t.Error("applyUpdate reported a price drop for the same price")
	}
	if mug.Stock != 0 {
		t.Errorf("stock = %d, want 0", mug.Stock)
	}
}
