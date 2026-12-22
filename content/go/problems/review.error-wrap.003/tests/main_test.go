package main

import "testing"

func testStore() Store {
	return Store{
		Orders:    map[int]Order{17: {Item: "mug", AddressID: 3}},
		Addresses: map[int]string{3: "Seoul"},
	}
}

func TestOrderPage(t *testing.T) {
	page, err := orderPage(testStore(), 17)
	if page != "mug to Seoul" || status(err) != 200 {
		t.Errorf("order 17 = %q, %d, want \"mug to Seoul\", 200", page, status(err))
	}
}

func TestOrderPageUnknownOrder(t *testing.T) {
	_, err := orderPage(testStore(), 99)
	if status(err) != 404 {
		t.Errorf("status of order 99 = %d, want 404", status(err))
	}
}

func TestOrderPageStoreDown(t *testing.T) {
	_, err := orderPage(Store{Down: true}, 17)
	if status(err) != 500 {
		t.Errorf("status with the store down = %d, want 500", status(err))
	}
}
