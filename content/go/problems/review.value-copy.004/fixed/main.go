package main

import (
	"errors"
	"fmt"
)

var (
	ErrNoPass = errors.New("no pass")
	ErrUsedUp = errors.New("pass used up")
)

type Pass struct {
	Left      int
	LastVisit string
}

// passes maps a member ID to that member's pass.
func enter(passes map[string]Pass, id, day string) (int, error) {
	pass, ok := passes[id]
	if !ok {
		return 0, fmt.Errorf("member %s: %w", id, ErrNoPass)
	}
	if pass.Left == 0 {
		return 0, fmt.Errorf("member %s: %w", id, ErrUsedUp)
	}
	pass.Left--
	pass.LastVisit = day
	passes[id] = pass
	return pass.Left, nil
}

func main() {
	passes := map[string]Pass{"m-17": {Left: 10}}
	left, err := enter(passes, "m-17", "2026-03-02")
	fmt.Println(left, err)
}
