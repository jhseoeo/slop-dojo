package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	steps := balanceHistory([]int{500, 100}, []Transfer{
		{From: 0, To: 1, Amount: 200},
		{From: 1, To: 0, Amount: 50},
	})
	for _, b := range steps {
		fmt.Printf("> A %d, B %d\n", b[0], b[1])
	}
}
