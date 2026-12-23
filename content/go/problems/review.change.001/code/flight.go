package main

import (
	"fmt"
	"strings"
)

// Flight is one ride and the people on it.
type Flight struct {
	Balloon string
	Aboard  []string
	Place   string // where it came down
}

func newFlight(balloon string, riders []string, pilot string) Flight {
	return Flight{Balloon: balloon, Aboard: append(riders, pilot)}
}

func (f Flight) landedAt(place string) Flight {
	f.Place = place
	return f
}

func (f Flight) list() string {
	return fmt.Sprintf("%s: %s", f.Balloon, strings.Join(f.Aboard, ", "))
}
