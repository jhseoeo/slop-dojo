package main

import (
	"slices"
	"testing"
)

func TestHostCommandsDryRun(t *testing.T) {
	got := hostCommands(commonArgs(true), []string{"web-1", "web-2"}, nil)
	want := [][]string{
		{"deploy", "--env=prod", "--timeout=60s", "--dry-run", "--host=web-1"},
		{"deploy", "--env=prod", "--timeout=60s", "--dry-run", "--host=web-2"},
	}
	if !slices.EqualFunc(got, want, slices.Equal[[]string]) {
		t.Errorf("hostCommands = %v, want %v", got, want)
	}
}
