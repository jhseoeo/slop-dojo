package main

import (
	"fmt"
	"log"
	"maps"
	"slices"
	"strings"
)

type Command func(args string) string

func reply(commands map[string]Command, message string) string {
	name, args, _ := strings.Cut(message, " ")
	command, ok := commands[name]
	if !ok {
		names := slices.Sorted(maps.Keys(commands))
		return "commands: " + strings.Join(names, ", ")
	}
	return run(name, command, args)
}

func run(name string, command Command, args string) string {
	answer := ""
	defer func() {
		if r := recover(); r != nil {
			log.Printf("%s %q: %v", name, args, r)
			answer = "something went wrong"
		}
	}()
	answer = command(args)
	return answer
}

func main() {
	commands := map[string]Command{
		"echo":  func(args string) string { return args },
		"first": func(args string) string { return strings.Fields(args)[0] },
	}
	fmt.Println(reply(commands, "first tea coffee"))
	fmt.Println(reply(commands, "help"))
}
