package main

import "testing"

func TestApplyCoupon(t *testing.T) {
	cart := []Item{
		{Name: "mug", Price: 12000, Qty: 2},
		{Name: "pen", Price: 3000, Qty: 1},
	}
	if got := applyCoupon(cart, 10); got != 24300 {
		t.Errorf("applyCoupon(10%%) = %d, want 24300", got)
	}
}

func TestApplyCouponRoundsDiscountDown(t *testing.T) {
	cart := []Item{{Name: "sticker", Price: 995, Qty: 1}}
	if got := applyCoupon(cart, 15); got != 846 {
		t.Errorf("applyCoupon(15%%) = %d, want 846", got)
	}
}

func TestApplyCouponEmptyCart(t *testing.T) {
	if got := applyCoupon(nil, 10); got != 0 {
		t.Errorf("applyCoupon(empty) = %d, want 0", got)
	}
}
