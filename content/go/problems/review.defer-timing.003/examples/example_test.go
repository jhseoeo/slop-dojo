package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	commands := map[string]Command{
		"say":   func(args string) string { return args },
		"lunch": func(string) string { panic("no menu") },
	}
	fmt.Printf("> %q\n", reply(commands, "say hello"))
	fmt.Printf("> %q\n", reply(commands, "lunch"))
}
