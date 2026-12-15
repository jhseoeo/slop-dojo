package main

import (
	"slices"
	"testing"
)

func TestActiveOrders(t *testing.T) {
	got := activeOrders([]Order{
		{ID: 1, CreatedAt: 1700000300},
		{ID: 2, Canceled: true, CreatedAt: 1700000100},
		{ID: 3, CreatedAt: 1700000200},
		{ID: 4, CreatedAt: 1700000000},
	})
	var ids []int
	for _, o := range got {
		ids = append(ids, o.ID)
	}
	if want := []int{4, 3, 1}; !slices.Equal(ids, want) {
		t.Errorf("activeOrders IDs = %v, want %v", ids, want)
	}
}
