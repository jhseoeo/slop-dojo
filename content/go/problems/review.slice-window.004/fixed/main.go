package main

import (
	"fmt"
	"slices"
)

func splitTeams(names []string, size int) [][]string {
	var teams [][]string
	for i := 0; i < len(names); i += size {
		end := min(i+size, len(names))
		teams = append(teams, slices.Clone(names[i:end]))
	}
	return teams
}

func main() {
	names := []string{"mina", "joon", "sora", "hana", "theo"}
	for i, team := range splitTeams(names, 2) {
		fmt.Println(i+1, team)
	}
}
