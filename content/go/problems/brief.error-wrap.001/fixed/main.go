package main

import (
	"errors"
	"fmt"
	"log"
)

type Booking struct {
	Name string
	Time string
}

func book(b Booking, insert func(Booking) error) error {
	err := insert(b)
	if err != nil {
		log.Printf("book %s: %v", b.Time, err)
		return errors.New("we could not save your booking, please try again")
	}
	return nil
}

func main() {
	err := book(Booking{Name: "mina", Time: "18:00"}, func(Booking) error {
		return errors.New("insert bookings: dial 10.0.3.7:5432: connection refused")
	})
	fmt.Println(err)
}
