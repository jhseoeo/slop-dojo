package main

import "fmt"

type Player struct {
	Name  string
	Score int
}

func main() {
	players := []Player{{Name: "mina", Score: 3}, {Name: "joon", Score: 5}}

	second := &players[1]
	same := second
	same.Score = 7

	fmt.Println(players[1].Score)
	fmt.Println(*second)
}
