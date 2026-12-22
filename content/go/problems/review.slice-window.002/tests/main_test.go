package main

import (
	"slices"
	"testing"
)

func TestBalanceHistory(t *testing.T) {
	start := []int{100, 50, 0}
	got := balanceHistory(start, []Transfer{
		{From: 0, To: 1, Amount: 30},
		{From: 1, To: 2, Amount: 20},
		{From: 0, To: 2, Amount: 10},
	})
	if len(got) != 3 {
		t.Fatalf("balanceHistory returned %d steps, want 3", len(got))
	}
	if want := []int{60, 60, 30}; !slices.Equal(got[2], want) {
		t.Errorf("last step = %v, want %v", got[2], want)
	}
	if want := []int{100, 50, 0}; !slices.Equal(start, want) {
		t.Errorf("start changed to %v, want %v", start, want)
	}
}
