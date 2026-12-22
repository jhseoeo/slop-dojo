package main

import "testing"

func TestTrialPlan(t *testing.T) {
	pro := Plan{Name: "pro", Price: 19000, Limits: map[string]int{"members": 20, "projects": 50}}
	got := trialPlan(pro)
	if got.Name != "pro trial" || got.Price != 0 {
		t.Errorf("trial = %q at %d, want \"pro trial\" at 0", got.Name, got.Price)
	}
	if got.Limits["members"] != 2 || got.Limits["projects"] != 50 {
		t.Errorf("trial limits = %v, want members 2 and projects 50", got.Limits)
	}
}
