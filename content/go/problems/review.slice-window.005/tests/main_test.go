package main

import (
	"reflect"
	"testing"
)

func TestResults(t *testing.T) {
	got := results(map[string][]int{
		"mina": {62, 62, 65, 71},
		"joon": {70, 72, 75},
		"sora": {80, 81},
	})
	want := []Result{
		{Name: "joon", Median: 72, Laps: []int{70, 72, 75}},
		{Name: "mina", Median: 65, Laps: []int{62, 62, 65, 71}},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("results = %v, want %v", got, want)
	}
}

func TestResultsTooFewLaps(t *testing.T) {
	got := results(map[string][]int{"sora": {80, 81}})
	if len(got) != 0 {
		t.Errorf("results = %v, want none", got)
	}
}
