package main

import (
	"errors"
	"fmt"
	"strings"
)

var (
	ErrNoMeal    = errors.New("no meal")
	ErrDuplicate = errors.New("duplicate name")
)

type Guest struct {
	Name string
	Meal string
	Seat int
}

func parseGuest(line string, seats map[string]int) (Guest, error) {
	name, meal, _ := strings.Cut(line, ",")
	if meal == "" {
		return Guest{}, fmt.Errorf("line %q: %w", line, ErrNoMeal)
	}
	seat, ok := seats[name]
	if !ok {
		return Guest{}, fmt.Errorf("guest %s: no seat", name)
	}
	return Guest{Name: name, Meal: meal, Seat: seat}, nil
}

func guestList(lines []string, seats map[string]int) (map[string]*Guest, error) {
	var parsed []Guest
	for _, line := range lines {
		g, err := parseGuest(line, seats)
		if errors.Is(err, ErrNoMeal) {
			continue
		}
		if err != nil {
			return nil, err
		}
		parsed = append(parsed, g)
	}

	guests := make(map[string]*Guest)
	for _, guest := range parsed {
		if guests[guest.Name] != nil {
			return nil, fmt.Errorf("guest %s: %w", guest.Name, ErrDuplicate)
		}
		guests[guest.Name] = &guest
	}
	return guests, nil
}

func main() {
	seats := map[string]int{"mina": 1, "joon": 2}
	guests, err := guestList([]string{"mina,pasta", "joon,curry"}, seats)
	fmt.Println(len(guests), err)
}
