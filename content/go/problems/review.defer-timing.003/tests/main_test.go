package main

import (
	"bytes"
	"log"
	"os"
	"strings"
	"testing"
)

var commands = map[string]Command{
	"echo":  func(args string) string { return args },
	"first": func(args string) string { return strings.Fields(args)[0] },
}

func TestReply(t *testing.T) {
	if got := reply(commands, "echo good morning"); got != "good morning" {
		t.Errorf("echo = %q", got)
	}
	if got := reply(commands, "first tea coffee"); got != "tea" {
		t.Errorf("first = %q", got)
	}
}

func TestReplyUnknown(t *testing.T) {
	if got, want := reply(commands, "lunch"), "commands: echo, first"; got != want {
		t.Errorf("reply = %q, want %q", got, want)
	}
}

func TestReplyLogsPanic(t *testing.T) {
	var out bytes.Buffer
	log.SetOutput(&out)
	defer log.SetOutput(os.Stderr)
	reply(commands, "first")
	if !strings.Contains(out.String(), "first") {
		t.Errorf("log = %q, want the command name in it", out.String())
	}
	if got := reply(commands, "echo still here"); got != "still here" {
		t.Errorf("echo after a panic = %q", got)
	}
}
