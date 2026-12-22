package main

import "fmt"

func guestList(visits []string) []string {
	seen := map[string]bool{}
	var names []string
	for _, name := range visits {
		if !seen[name] {
			seen[name] = true
			names = append(names, name)
		}
	}
	return names
}

func main() {
	visits := []string{"mina", "joon", "mina", "sora"}
	fmt.Println(guestList(visits))
}
