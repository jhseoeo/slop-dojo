package main

import "fmt"

type Score struct {
	Name   string
	Points int
}

func double(s Score) Score {
	s.Points *= 2
	return s
}

func reset(s *Score) {
	s.Points = 0
}

func main() {
	a := Score{Name: "mina", Points: 10}
	b := double(a)
	reset(&a)
	fmt.Println(a.Points, b.Points)
}
