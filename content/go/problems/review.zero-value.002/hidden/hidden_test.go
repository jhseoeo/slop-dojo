package main

import "testing"

func TestDailyHighsBelowZero(t *testing.T) {
	got := dailyHighs([]Reading{
		{Station: "summit", Celsius: -12.4},
		{Station: "summit", Celsius: -8.9},
	})
	if high, ok := got["summit"]; !ok || high != -8.9 {
		t.Errorf("summit = %v (present: %t), want -8.9", high, ok)
	}
}
