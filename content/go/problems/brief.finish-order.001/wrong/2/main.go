package main

import "fmt"

func menuNames(dishes []string, translate func(dish string) string) []string {
	results := make(chan string)
	for _, dish := range dishes {
		go func() { results <- translate(dish) }()
	}
	names := make([]string, 0, len(dishes))
	for range dishes {
		names = append(names, <-results)
	}
	return names
}

func main() {
	english := map[string]string{"naengmyeon": "cold noodles", "galbijjim": "braised ribs"}
	names := menuNames([]string{"naengmyeon", "galbijjim"}, func(dish string) string { return english[dish] })
	fmt.Println(len(names), "dishes")
}
