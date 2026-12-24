package main

import "fmt"

// check tells the captain whether the boat can take the route.
func check(office Office, names, route []string, draft int) string {
	chart, err := load(office, names)
	if err != nil {
		return "stay in port: " + err.Error()
	}
	return chart.follow(route, draft)
}

func main() {
	office := func(name string) (map[string]int, error) {
		return map[string]int{"North Gate": 9, "Gull Rock": 6}, nil
	}
	draft := 5 // this boat goes 5 meters down into the water
	fmt.Println(check(office, []string{"whole bay"}, []string{"North Gate", "Gull Rock"}, draft))
}
