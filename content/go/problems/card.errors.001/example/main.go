package main

import (
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("not found")

type SizeError struct {
	Max int
}

func (e *SizeError) Error() string {
	return "file too large"
}

func open(name string) error {
	if name == "big.png" {
		return fmt.Errorf("open %s: %w", name, &SizeError{Max: 5})
	}
	return fmt.Errorf("open %s: %w", name, ErrNotFound)
}

func main() {
	err := open("cat.png")
	fmt.Println(err)
	fmt.Println(err == ErrNotFound)
	fmt.Println(errors.Is(err, ErrNotFound))

	text := fmt.Errorf("open: %v", ErrNotFound)
	fmt.Println(errors.Is(text, ErrNotFound))

	var size *SizeError
	if errors.As(open("big.png"), &size) {
		fmt.Println("max:", size.Max)
	}
}
