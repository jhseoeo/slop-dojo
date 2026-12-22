package main

import (
	"slices"
	"testing"
)

func TestPreviewLeavesOrders(t *testing.T) {
	orders := []Order{{ID: "A-1", Grade: "gold", Price: 20000}, {ID: "A-2", Grade: "basic", Price: 8000}}
	before := slices.Clone(orders)
	preview(orders, map[string]int{"gold": 10})
	if !slices.Equal(orders, before) {
		t.Errorf("orders = %+v, want %+v", orders, before)
	}
}

func TestPreviewWithoutDiscount(t *testing.T) {
	orders := []Order{{ID: "A-2", Grade: "basic", Price: 8000}, {ID: "A-1", Grade: "gold", Price: 995}}
	want := []Order{{ID: "A-2", Grade: "basic", Price: 8000}, {ID: "A-1", Grade: "gold", Price: 896, Discount: 99}}
	if got := preview(orders, map[string]int{"gold": 10}); !slices.Equal(got, want) {
		t.Errorf("got %+v, want %+v", got, want)
	}
	if got := preview(orders[:1], nil); !slices.Equal(got, want[:1]) {
		t.Errorf("without any discounts got %+v, want %+v", got, want[:1])
	}
}
