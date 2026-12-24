package main

import "fmt"

// check tells the captain whether the boat can take the route.
func check(office Office, names, route []string) string {
	chart, err := load(office, names)
	if err != nil {
		return "stay in port: " + err.Error()
	}
	return chart.follow(route)
}

func main() {
	office := func(name string) (map[string]int, error) {
		return map[string]int{"North Gate": 9, "Gull Rock": 6}, nil
	}
	fmt.Println(check(office, []string{"whole bay"}, []string{"North Gate", "Gull Rock"}))
}
