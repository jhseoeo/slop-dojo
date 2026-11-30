package main

import (
	"fmt"

	"example.com/counts"
)

type Counts struct{ m map[string]int }

func (c *Counts) Add(k string) {
	if c.m == nil {
		c.m = map[string]int{}
	}
	c.m[k]++
}

func main() {
	c := &Counts{}
	c.Add("a")
	fmt.Println(c.m, counts.Version)
}
