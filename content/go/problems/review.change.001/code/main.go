package main

import "fmt"

// Desk is the program at the ticket desk.
type Desk struct {
	line    Line
	flights []Flight
}

func (d *Desk) takeOff(balloon string, seats int, pilot string) string {
	f := newFlight(balloon, d.line.next(seats), pilot)
	d.flights = append(d.flights, f)
	return f.list()
}

func (d *Desk) land(balloon, place string) {
	for i, f := range d.flights {
		if f.Balloon == balloon && f.Place == "" {
			d.flights[i] = f.landedAt(place)
		}
	}
}

// pickUps tells the driver where to go.
func (d *Desk) pickUps() []string {
	var out []string
	for _, f := range d.flights {
		if f.Place != "" {
			out = append(out, fmt.Sprintf("%s at %s: %d aboard", f.Balloon, f.Place, len(f.Aboard)))
		}
	}
	return out
}

func (d *Desk) sign() string {
	return signText(d.line.waiting)
}

func main() {
	var d Desk
	d.line.join("mina")
	d.line.join("joon")
	fmt.Println(d.sign())
	fmt.Println(d.takeOff("red", 2, "captain Han"))
	d.land("red", "Oak Farm")
	fmt.Println(d.pickUps())
}
