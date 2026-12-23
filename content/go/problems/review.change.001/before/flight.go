package main

import (
	"fmt"
	"strings"
)

// Flight is one ride and the people on it.
type Flight struct {
	Balloon string
	Aboard  []string
}

func newFlight(balloon string, riders []string) Flight {
	return Flight{Balloon: balloon, Aboard: riders}
}

func (f Flight) list() string {
	return fmt.Sprintf("%s: %s", f.Balloon, strings.Join(f.Aboard, ", "))
}
