package main

import (
	"errors"
	"fmt"
)

var ErrFull = errors.New("no free table")

type Booking struct {
	ID    int
	Name  string
	Phone string
	Memo  string
	Day   string
	Table string
}

func freeTable(tables, taken []string) (string, error) {
	for _, table := range tables {
		used := false
		for _, t := range taken {
			if t == table {
				used = true
				break
			}
		}
		if !used {
			return table, nil
		}
	}
	return "", ErrFull
}

func move(b Booking, day string, tables, taken []string) (Booking, error) {
	table, err := freeTable(tables, taken)
	if err != nil {
		return b, fmt.Errorf("move booking %d to %s: %w", b.ID, day, err)
	}
	return Booking{
		ID:    b.ID,
		Name:  b.Name,
		Phone: b.Phone,
		Day:   day,
		Table: table,
	}, nil
}

func main() {
	b := Booking{ID: 7, Name: "mina", Phone: "010-1234-5678", Day: "Fri", Table: "A1"}
	fmt.Println(move(b, "Sat", []string{"A1", "A2", "B1"}, []string{"A1"}))
}
