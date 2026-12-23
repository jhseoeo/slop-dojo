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

func TestReplyKeepsEmptyAnswer(t *testing.T) {
	commands := map[string]Command{
		"echo": func(args string) string { return args },
	}
	if got := reply(commands, "echo"); got != "" {
		t.Errorf("reply = %q, want the empty answer the command gave", got)
	}
}
