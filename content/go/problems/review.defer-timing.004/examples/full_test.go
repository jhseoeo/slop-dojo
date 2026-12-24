package main

import (
	"fmt"
	"strings"
	"testing"
)

func TestFull(t *testing.T) {
	r := &Roster{Limit: 2, Days: map[string][]string{
		"fri": {"dani", "rina"},
		"sat": {"theo", "yuna"},
	}}
	if _, err := moveShift(r, "rina", "fri", "sat"); err == nil {
		t.Fatal("no error")
	}
	fmt.Println(">", strings.Join(r.Days["fri"], ", "))
}
