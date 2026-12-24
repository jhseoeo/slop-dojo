package main

import (
	"fmt"
	"strings"
	"testing"
)

func TestNotice(t *testing.T) {
	r := &Roster{Limit: 3, Days: map[string][]string{
		"fri": {"dani", "noah", "rina"},
		"sat": {"theo"},
	}}
	before, err := moveShift(r, "noah", "fri", "sat")
	if err != nil {
		t.Fatal(err)
	}
	fmt.Println(">", strings.Join(before, ", "))
}
