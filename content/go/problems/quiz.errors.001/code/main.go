package main

import (
	"errors"
	"fmt"
)

var ErrFull = errors.New("disk full")

func write() error {
	return ErrFull
}

func save() error {
	return fmt.Errorf("save: %w", write())
}

func backup() error {
	return fmt.Errorf("backup: %v", save())
}

func main() {
	saved := save()
	backedUp := backup()
	fmt.Println(saved == ErrFull, errors.Is(saved, ErrFull), errors.Is(backedUp, ErrFull))
}
