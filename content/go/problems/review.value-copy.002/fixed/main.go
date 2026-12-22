package main

import "fmt"

type Product struct {
	Name  string
	Price int
	Stock int
}

func applyUpdate(p *Product, price, stock int) bool {
	before := *p
	p.Price = price
	p.Stock = stock
	return p.Price < before.Price
}

func main() {
	mug := Product{Name: "mug", Price: 12000, Stock: 3}
	applyUpdate(&mug, 13000, 20)
	fmt.Println(mug)
}
