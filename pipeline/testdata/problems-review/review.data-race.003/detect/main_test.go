package main

import "testing"

func TestCount(t *testing.T) {
	if count(10) != 10 {
		t.Fatal("wrong")
	}
}
