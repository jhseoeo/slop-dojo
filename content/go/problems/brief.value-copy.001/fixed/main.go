package main

import "fmt"

type Parking struct {
	Plate   string
	Entered string
	Paid    bool
}

func find(parked []Parking, plate string) (*Parking, bool) {
	for i := range parked {
		if parked[i].Plate == plate {
			return &parked[i], true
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
