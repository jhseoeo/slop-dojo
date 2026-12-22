package main

import (
	"maps"
	"testing"
)

func TestMergeSettings(t *testing.T) {
	defaults := map[string]int{"retries": 3, "timeout": 30}
	got := mergeSettings(defaults, map[string]int{"timeout": 10})
	want := map[string]int{"retries": 3, "timeout": 10}
	if !maps.Equal(got, want) {
		t.Errorf("mergeSettings = %v, want %v", got, want)
	}
}

func TestMergeSettingsNoUser(t *testing.T) {
	defaults := map[string]int{"retries": 3, "timeout": 30}
	if got := mergeSettings(defaults, nil); !maps.Equal(got, defaults) {
		t.Errorf("mergeSettings with no user settings = %v, want %v", got, defaults)
	}
}
