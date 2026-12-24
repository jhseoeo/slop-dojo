package main

import (
	"testing"
	"testing/synctest"
)

func TestTheNewestDepthIsUsed(t *testing.T) {
	names := []string{"whole bay", "this week", "today"}
	sheets := map[string]map[string]int{
		"whole bay": {"North Gate": 2, "Gull Rock": 8, "Old Pier": 6},
		"this week": {"North Gate": 9, "Gull Rock": 5},
		"today":     {"Gull Rock": 2},
	}
	for _, arrive := range [][]string{
		{"today", "this week", "whole bay"},
		{"whole bay", "this week", "today"},
		{"this week", "today", "whole bay"},
	} {
		synctest.Test(t, func(t *testing.T) {
			gates := map[string]chan bool{}
			for _, name := range names {
				gates[name] = make(chan bool)
			}
			asked := make(chan string, len(names))
			office := func(name string) (map[string]int, error) {
				asked <- name
				<-gates[name]
				return sheets[name], nil
			}
			var got string
			go func() {
				got = check(office, names, []string{"Old Pier", "North Gate", "Gull Rock"}, 3)
			}()
			synctest.Wait()
			if len(asked) != len(names) {
				t.Errorf("%d sheets were asked for together, want %d", len(asked), len(names))
			}
			for _, name := range arrive {
				close(gates[name])
				synctest.Wait()
			}
			if want := "stop before Gull Rock"; got != want {
				t.Errorf("sheets came as %q: %q, want %q", arrive, got, want)
			}
		})
	}
}

func TestADayWithoutANewSheet(t *testing.T) {
	office := func(name string) (map[string]int, error) {
		if name == "today" {
			return nil, errNoSheet
		}
		return map[string]int{"Gull Rock": 8}, nil
	}
	got := check(office, []string{"whole bay", "today"}, []string{"Gull Rock"}, 3)
	if want := "clear"; got != want {
		t.Errorf("no sheet today: %q, want %q", got, want)
	}
}
