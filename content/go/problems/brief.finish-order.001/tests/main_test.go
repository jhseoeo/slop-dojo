package main

import (
	"slices"
	"testing"
)

func TestMenuNames(t *testing.T) {
	english := map[string]string{"naengmyeon": "cold noodles", "galbijjim": "braised ribs"}
	names := menuNames([]string{"naengmyeon", "galbijjim"}, func(dish string) string { return english[dish] })
	slices.Sort(names)
	if want := []string{"braised ribs", "cold noodles"}; !slices.Equal(names, want) {
		t.Errorf("names = %v, want %v", names, want)
	}
}
