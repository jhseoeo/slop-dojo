package main

import "fmt"

func mergeSettings(defaults, user map[string]int) map[string]int {
	merged := make(map[string]int, len(defaults))
	for name, def := range defaults {
		merged[name] = def
		if v := user[name]; v != 0 {
			merged[name] = v
		}
	}
	return merged
}

func main() {
	defaults := map[string]int{"retries": 3, "timeout": 30}
	user := map[string]int{"timeout": 10}
	fmt.Println(mergeSettings(defaults, user))
}
