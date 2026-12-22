package main

import (
	"errors"
	"fmt"
	"slices"
)

var ErrFull = errors.New("no free seat")

// section returns the seats that one ticket window sells.
func section(seats []string, from, to int) []string {
	return seats[from:to]
}

func book(seats []string, name string) error {
	i := slices.Index(seats, "")
	if i < 0 {
		return fmt.Errorf("book for %s: %w", name, ErrFull)
	}
	seats[i] = name
	return nil
}

func main() {
	hall := make([]string, 6)
	left := section(hall, 0, 3)
	right := section(hall, 3, 6)
	fmt.Println(book(left, "mina"), book(right, "joon"))
	fmt.Printf("%q\n", hall)
}
