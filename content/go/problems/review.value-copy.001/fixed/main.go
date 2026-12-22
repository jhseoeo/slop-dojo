package main

import "fmt"

type Item struct {
	Name  string
	Price int
	Qty   int
}

func applyCoupon(items []Item, percent int) int {
	total := 0
	for i := range items {
		items[i].Price -= items[i].Price * percent / 100
		total += items[i].Price * items[i].Qty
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
