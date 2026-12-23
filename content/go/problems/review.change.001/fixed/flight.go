package main

import (
	"fmt"
	"slices"
	"strings"
)

// Flight is one ride and the people on it.
type Flight struct {
	Balloon string
	Aboard  []string
	Place   string // where it came down
}

func newFlight(balloon string, riders []string, pilot string) Flight {
	aboard := append(slices.Clone(riders), pilot)
	return Flight{Balloon: balloon, Aboard: aboard}
}

func (f Flight) landedAt(place string) Flight {
	f.Place = place
	return f
}

func (f Flight) list() string {
	return fmt.Sprintf("%s: %s", f.Balloon, strings.Join(f.Aboard, ", "))
}
