package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	g := &Gateway{Limit: 2, Wait: 120}
	sent, wait := sendAll(g, []string{"010-0000-0001", "010-0000-0002", "010-0000-0003"})
	fmt.Printf("> sent %d, wait %d\n", sent, wait)
}
