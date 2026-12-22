package main

import (
	"errors"
	"testing"
)

func TestEnter(t *testing.T) {
	passes := map[string]Pass{"m-17": {Left: 10}}
	left, err := enter(passes, "m-17", "2026-03-02")
	if err != nil {
		t.Fatal(err)
	}
	if left != 9 {
		t.Errorf("left = %d, want 9", left)
	}
}

func TestEnterUsedUp(t *testing.T) {
	passes := map[string]Pass{"m-17": {Left: 0}}
	if _, err := enter(passes, "m-17", "2026-03-02"); !errors.Is(err, ErrUsedUp) {
		t.Errorf("err = %v, want ErrUsedUp", err)
	}
}

func TestEnterNoPass(t *testing.T) {
	if _, err := enter(map[string]Pass{}, "m-99", "2026-03-02"); !errors.Is(err, ErrNoPass) {
		t.Errorf("err = %v, want ErrNoPass", err)
	}
}
