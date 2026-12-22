package main

import "testing"

func TestStatusMissingAddress(t *testing.T) {
	s := Store{Orders: map[int]Order{17: {Item: "mug", AddressID: 3}}}
	_, err := orderPage(s, 17)
	if status(err) != 500 {
		t.Errorf("status of an order without its address = %d, want 500", status(err))
	}
}
