package main

import "testing"

func TestAdd(t *testing.T) {
	c := &Counts{}
	c.Add("a")
	if c.m["a"] != 1 {
		t.Fatal("want 1")
	}
}
