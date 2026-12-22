package main

import (
	"slices"
	"testing"
)

func TestBalanceHistoryKeepsEachStep(t *testing.T) {
	got := balanceHistory([]int{100, 0}, []Transfer{
		{From: 0, To: 1, Amount: 30},
		{From: 0, To: 1, Amount: 20},
	})
	want := [][]int{{70, 30}, {50, 50}}
	if !slices.EqualFunc(got, want, slices.Equal[[]int]) {
		t.Errorf("balanceHistory = %v, want %v", got, want)
	}
}
