package main

import (
	"errors"
	"testing"
)

func TestCheck(t *testing.T) {
	sheets := map[string]map[string]int{
		"whole bay": {"North Gate": 9, "Gull Rock": 6},
		"today":     {"Old Pier": 2},
	}
	office := func(name string) (map[string]int, error) {
		if sheet, ok := sheets[name]; ok {
			return sheet, nil
		}
		return nil, errors.New("the line is down")
	}
	tests := []struct {
		names, route []string
		draft        int
		want         string
	}{
		{[]string{"whole bay", "today"}, []string{"North Gate", "Gull Rock"}, 3, "clear"},
		{[]string{"whole bay", "today"}, []string{"North Gate", "Gull Rock"}, 7, "stop before Gull Rock"},
		{[]string{"whole bay", "today"}, []string{"North Gate", "Old Pier"}, 3, "stop before Old Pier"},
		{[]string{"whole bay", "today"}, []string{"North Gate", "Seal Cove"}, 3, "stop before Seal Cove"},
		{[]string{"whole bay", "this week"}, []string{"North Gate"}, 3, "stay in port: this week: the line is down"},
	}
	for _, tt := range tests {
		if got := check(office, tt.names, tt.route, tt.draft); got != tt.want {
			t.Errorf("check(%v, %v, %d) = %q, want %q", tt.names, tt.route, tt.draft, got, tt.want)
		}
	}
}
