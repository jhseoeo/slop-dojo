package main

import (
	"errors"
	"fmt"
)

var (
	ErrNotEnough = errors.New("not enough points")
	ErrLocked    = errors.New("wallet locked")
)

type Wallet struct {
	Points int
	Locked bool
}

func spend(w *Wallet, price int) error {
	if w.Locked {
		return ErrLocked
	}
	if w.Points < price {
		return ErrNotEnough
	}
	w.Points -= price
	return nil
}

func pay(w *Wallet, orderID string, price int) error {
	err := spend(w, price)
	if err != nil {
		return fmt.Errorf("order %s: %v", orderID, err)
	}
	return nil
}

func nextPage(err error) string {
	if err == nil {
		return "done"
	}
	if errors.Is(err, ErrNotEnough) {
		return "charge"
	}
	return "error"
}

func main() {
	w := Wallet{Points: 5000}
	err := pay(&w, "A-17", 3000)
	fmt.Println(nextPage(err), w.Points)
}
