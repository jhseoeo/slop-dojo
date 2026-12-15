package main

import (
	"slices"
	"testing"
)

func TestKeepsInputUnchanged(t *testing.T) {
	orders := []Order{
		{ID: 1, Canceled: true, CreatedAt: 1700000300},
		{ID: 2, CreatedAt: 1700000200},
		{ID: 3, CreatedAt: 1700000100},
	}
	before := slices.Clone(orders)
	got := activeOrders(orders)
	if len(got) != 2 {
		t.Fatalf("activeOrders returned %d orders, want 2", len(got))
	}
	if !slices.Equal(orders, before) {
		t.Errorf("activeOrders changed its input:\ngot  %v\nwant %v", orders, before)
	}
}
