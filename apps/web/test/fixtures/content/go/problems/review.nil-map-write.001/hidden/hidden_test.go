package main

import (
	"reflect"
	"testing"
)

func TestCountActions(t *testing.T) {
	got := countActions([]Event{
		{User: "mina", Action: "login"},
		{User: "joon", Action: "upload"},
		{User: "mina", Action: "login"},
	})
	want := map[string]map[string]int{
		"mina": {"login": 2},
		"joon": {"upload": 1},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("countActions = %v, want %v", got, want)
	}
}
