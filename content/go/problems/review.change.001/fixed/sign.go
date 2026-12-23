package main

import "strings"

// signText is what the sign at the gate shows: the next three people.
func signText(waiting []string) string {
	return "next: " + strings.Join(waiting[:min(3, len(waiting))], ", ")
}
