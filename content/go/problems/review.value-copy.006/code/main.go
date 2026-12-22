package main

import "fmt"

type Order struct {
	ID       string
	Grade    string
	Price    int
	Discount int
}

// preview returns the orders as they would look with the discount.
func preview(orders []Order, percent map[string]int) []Order {
	out := make([]Order, 0, len(orders))
	for _, o := range orders {
		o.Discount = o.Price * percent[o.Grade] / 100
		o.Price -= o.Discount
		out = append(out, o)
	}
	return out
}

func main() {
	orders := []Order{
		{ID: "A-1", Grade: "gold", Price: 20000},
		{ID: "A-2", Grade: "basic", Price: 8000},
	}
	percent := map[string]int{"gold": 10}
	for _, o := range preview(orders, percent) {
		fmt.Println(o.ID, o.Price, o.Discount)
	}
}
