package main

import "testing"

func TestReplyAfterPanic(t *testing.T) {
	commands := map[string]Command{
		"boom": func(string) string { panic("boom") },
	}
	if got, want := reply(commands, "boom"), "something went wrong"; got != want {
		t.Errorf("reply = %q, want %q", got, want)
	}
}
