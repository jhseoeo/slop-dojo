package main

import (
	"slices"
	"testing"
)

func TestHostCommands(t *testing.T) {
	got := hostCommands(commonArgs(false), []string{"web-1", "web-2", "web-3"}, []string{"web-2"})
	want := [][]string{
		{"deploy", "--env=prod", "--timeout=60s", "--host=web-1"},
		{"deploy", "--env=prod", "--timeout=60s", "--host=web-3"},
	}
	if !slices.EqualFunc(got, want, slices.Equal[[]string]) {
		t.Errorf("hostCommands = %v, want %v", got, want)
	}
}

func TestCommonArgsDryRun(t *testing.T) {
	got := commonArgs(true)
	want := []string{"deploy", "--env=prod", "--timeout=60s", "--dry-run"}
	if !slices.Equal(got, want) {
		t.Errorf("commonArgs(true) = %v, want %v", got, want)
	}
}
