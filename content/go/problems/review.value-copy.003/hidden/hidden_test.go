package main

import "testing"

func TestTrialPlanKeepsOriginalLimits(t *testing.T) {
	pro := Plan{Name: "pro", Price: 19000, Limits: map[string]int{"members": 20, "projects": 50}}
	trialPlan(pro)
	if got := pro.Limits["members"]; got != 20 {
		t.Errorf("original members limit = %d, want 20", got)
	}
}
