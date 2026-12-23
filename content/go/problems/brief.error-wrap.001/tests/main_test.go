package main

import (
	"bytes"
	"errors"
	"log"
	"strings"
	"testing"
)

func TestBook(t *testing.T) {
	var saved []Booking
	err := book(Booking{Name: "mina", Time: "18:00"}, func(b Booking) error {
		saved = append(saved, b)
		return nil
	})
	if err != nil || len(saved) != 1 || saved[0].Name != "mina" {
		t.Errorf("book = %v, saved %v", err, saved)
	}
}

func TestBookFails(t *testing.T) {
	var logged bytes.Buffer
	log.SetOutput(&logged)
	err := book(Booking{Name: "mina", Time: "18:00"}, func(Booking) error {
		return errors.New("connection refused")
	})
	if err == nil || err.Error() == "" {
		t.Errorf("book = %v, want an error with a text", err)
	}
	if !strings.Contains(logged.String(), "connection refused") {
		t.Errorf("the cause is not in the log: %q", logged.String())
	}
}
