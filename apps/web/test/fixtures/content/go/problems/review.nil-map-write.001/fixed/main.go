package main

import (
	"fmt"
	"maps"
	"slices"
)

type Event struct {
	User   string
	Action string
}

// countActions reports how many times each user performed each action.
func countActions(events []Event) map[string]map[string]int {
	counts := make(map[string]map[string]int)
	for _, e := range events {
		actions, ok := counts[e.User]
		if !ok {
			actions = make(map[string]int)
			counts[e.User] = actions
		}
		actions[e.Action]++
	}
	return counts
}

func main() {
	events := []Event{
		{User: "mina", Action: "login"},
		{User: "joon", Action: "login"},
		{User: "mina", Action: "upload"},
		{User: "mina", Action: "login"},
	}
	counts := countActions(events)
	for _, user := range slices.Sorted(maps.Keys(counts)) {
		fmt.Println(user, counts[user])
	}
}
