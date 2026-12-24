package main

import (
	"fmt"
	"strings"
	"testing"
)

func TestExample(t *testing.T) {
	teams := splitTeams([]string{"hana", "theo", "rina", "noah"}, 2)
	teams[0] = append(teams[0], "dani")
	fmt.Println(">", strings.Join(teams[0], ", "))
	fmt.Println(">", strings.Join(teams[1], ", "))
}
