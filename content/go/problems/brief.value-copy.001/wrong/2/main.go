package main

import "fmt"

type Parking struct {
	Plate   string
	Entered string
	Paid    bool
}

// The pointer is to the loop variable, which is already a copy.
func find(parked []Parking, plate string) (*Parking, bool) {
	for _, p := range parked {
		if p.Plate == plate {
			return &p, true
		}
	}
	return nil, false
}

func main() {
	parked := []Parking{{Plate: "12A3456", Entered: "09:10"}}
	p, ok := find(parked, "12A3456")
	if ok {
		p.Paid = true
	}
	fmt.Println(parked)
}
