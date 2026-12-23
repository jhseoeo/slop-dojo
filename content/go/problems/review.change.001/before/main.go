package main

import "fmt"

// Desk is the program at the ticket desk.
type Desk struct {
	line    Line
	flights []Flight
}

func (d *Desk) takeOff(balloon string, seats int) string {
	f := newFlight(balloon, d.line.next(seats))
	d.flights = append(d.flights, f)
	return f.list()
}

func (d *Desk) sign() string {
	return signText(d.line.waiting)
}

func main() {
	var d Desk
	d.line.join("mina")
	d.line.join("joon")
	fmt.Println(d.sign())
	fmt.Println(d.takeOff("red", 2))
}
