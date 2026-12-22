package main

import (
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("not found")

type Order struct {
	Item      string
	AddressID int
}

type Store struct {
	Down      bool
	Orders    map[int]Order
	Addresses map[int]string
}

func orderPage(s Store, id int) (string, error) {
	if s.Down {
		return "", errors.New("store down")
	}
	order, ok := s.Orders[id]
	if !ok {
		return "", fmt.Errorf("order %d: %w", id, ErrNotFound)
	}
	address, ok := s.Addresses[order.AddressID]
	if !ok {
		return "", fmt.Errorf("address %d: %w", order.AddressID, ErrNotFound)
	}
	return order.Item + " to " + address, nil
}

func status(err error) int {
	if err == nil {
		return 200
	}
	if errors.Is(err, ErrNotFound) {
		return 404
	}
	return 500
}

func main() {
	s := Store{
		Orders:    map[int]Order{17: {Item: "mug", AddressID: 3}},
		Addresses: map[int]string{3: "Seoul"},
	}
	page, err := orderPage(s, 17)
	fmt.Println(status(err), page)
}
