package main

import (
	"fmt"
	"strings"
	"testing"
)

func TestExample(t *testing.T) {
	cmds := hostCommands(commonArgs(true), []string{"db-1", "db-2"}, nil)
	for _, cmd := range cmds {
		fmt.Println(">", strings.Join(cmd, " "))
	}
}
