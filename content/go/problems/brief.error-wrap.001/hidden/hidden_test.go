package main

import (
	"errors"
	"io"
	"log"
	"strings"
	"testing"
)

func TestGuestSeesNoServerDetails(t *testing.T) {
	log.SetOutput(io.Discard)
	err := book(Booking{Name: "mina", Time: "18:00"}, func(Booking) error {
		return errors.New("insert bookings: dial 10.0.3.7:5432: connection refused")
	})
	if err == nil {
		t.Fatal("book reported success")
	}
	for _, inside := range []string{"10.0.3.7", "insert bookings", "connection refused"} {
		if strings.Contains(err.Error(), inside) {
			t.Errorf("the guest reads %q in %q", inside, err)
		}
	}
}
