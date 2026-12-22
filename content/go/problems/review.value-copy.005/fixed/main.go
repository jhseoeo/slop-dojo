package main

import (
	"errors"
	"fmt"
)

var ErrNoItem = errors.New("no such item")

type Item struct {
	Name  string
	Price int
	Gift  bool
}

type Order struct {
	Items []Item
}

func addItem(o *Order, name string, price int) {
	o.Items = append(o.Items, Item{Name: name, Price: price})
}

func addGiftWrap(o *Order, name string, fee int) error {
	for i := range o.Items {
		item := &o.Items[i]
		if item.Name == name {
			item.Gift = true
			addItem(o, "gift wrap", fee)
			return nil
		}
	}
	return fmt.Errorf("wrap %s: %w", name, ErrNoItem)
}

func total(o Order) int {
	sum := 0
	for _, item := range o.Items {
		sum += item.Price
	}
	return sum
}

func main() {
	var o Order
	addItem(&o, "mug", 12000)
	addItem(&o, "pen", 3000)
	addItem(&o, "notebook", 5000)
	fmt.Println(addGiftWrap(&o, "mug", 1500), total(o))
}
