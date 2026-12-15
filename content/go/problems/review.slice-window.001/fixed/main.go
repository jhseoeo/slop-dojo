package main

import (
	"cmp"
	"fmt"
	"slices"
)

type Order struct {
	ID        int
	Canceled  bool
	CreatedAt int64 // Unix seconds
}

// activeOrders returns the orders that are not canceled, oldest first.
func activeOrders(orders []Order) []Order {
	var active []Order
	for _, o := range orders {
		if !o.Canceled {
			active = append(active, o)
		}
	}
	slices.SortFunc(active, func(a, b Order) int {
		return cmp.Compare(a.CreatedAt, b.CreatedAt)
	})
	return active
}

func main() {
	orders := []Order{
		{ID: 1, CreatedAt: 1700000300},
		{ID: 2, Canceled: true, CreatedAt: 1700000100},
		{ID: 3, CreatedAt: 1700000200},
	}
	for _, o := range activeOrders(orders) {
		fmt.Println(o.ID, o.CreatedAt)
	}
}
