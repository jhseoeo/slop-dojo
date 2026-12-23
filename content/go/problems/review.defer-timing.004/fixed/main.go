package main

import (
	"errors"
	"fmt"
	"slices"
)

var (
	ErrNotWorking = errors.New("not working that day")
	ErrFull       = errors.New("day is full")
)

type Roster struct {
	Limit int
	Days  map[string][]string
}

func find(names []string, name string) (int, error) {
	i := slices.Index(names, name)
	if i < 0 {
		return 0, ErrNotWorking
	}
	return i, nil
}

func addShift(r *Roster, name, day string) error {
	if len(r.Days[day]) >= r.Limit {
		return fmt.Errorf("add to %s: %w", day, ErrFull)
	}
	r.Days[day] = append(r.Days[day], name)
	return nil
}

func moveShift(r *Roster, name, from, to string) ([]string, error) {
	before := slices.Clone(r.Days[from])
	i, err := find(before, name)
	if err != nil {
		return nil, fmt.Errorf("move %s: %w", name, err)
	}
	r.Days[from] = append(r.Days[from][:i], r.Days[from][i+1:]...)

	defer func() {
		if err != nil {
			r.Days[from] = before
		}
	}()

	err = addShift(r, name, to)
	if err != nil {
		return nil, fmt.Errorf("move %s: %w", name, err)
	}
	return before, nil
}

func main() {
	r := Roster{Limit: 3, Days: map[string][]string{
		"mon": {"mina", "joon", "sora"},
		"tue": {"yuna"},
	}}
	before, err := moveShift(&r, "sora", "mon", "tue")
	fmt.Println(before, r.Days, err)
}
