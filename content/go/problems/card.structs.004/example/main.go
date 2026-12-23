package main

import "fmt"

type Player struct {
	Name  string
	Score int
}

func main() {
	players := []Player{{Name: "mina", Score: 3}, {Name: "joon", Score: 5}}

	for i, p := range players {
		fmt.Println(&p == &players[i])
	}

	var last Player
	for _, last = range players {
		fmt.Println(last.Name)
	}
	fmt.Println("after:", last.Name)
}
