package main

import "testing"

func TestApplyCouponUpdatesCart(t *testing.T) {
	cart := []Item{
		{Name: "mug", Price: 12000, Qty: 2},
		{Name: "pen", Price: 3000, Qty: 1},
	}
	applyCoupon(cart, 10)
	if cart[0].Price != 10800 || cart[1].Price != 2700 {
		t.Errorf("prices in the cart = %d, %d, want 10800, 2700", cart[0].Price, cart[1].Price)
	}
}
