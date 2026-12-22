package main

import (
	"fmt"
	"slices"
)

// From and To are indexes into the balances.
type Transfer struct {
	From, To int
	Amount   int
}

func balanceHistory(start []int, transfers []Transfer) [][]int {
	balances := slices.Clone(start)
	var history [][]int
	for _, t := range transfers {
		balances[t.From] -= t.Amount
		balances[t.To] += t.Amount
		history = append(history, slices.Clone(balances))
	}
	return history
}

func main() {
	start := []int{100, 50, 0}
	fmt.Println(balanceHistory(start, []Transfer{{From: 0, To: 2, Amount: 30}}))
}
