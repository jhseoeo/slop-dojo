package main

import "fmt"

type Item struct {
	Name  string
	Price int
	Qty   int
}

func applyCoupon(items []Item, percent int) int {
	total := 0
	for _, item := range items {
		item.Price -= item.Price * percent / 100
		total += item.Price * item.Qty
	}
	return total
}

func main() {
	cart := []Item{
		{Name: "mug", Price: 12000, Qty: 2},
		{Name: "pen", Price: 3000, Qty: 1},
	}
	fmt.Println(applyCoupon(cart, 10))
}
