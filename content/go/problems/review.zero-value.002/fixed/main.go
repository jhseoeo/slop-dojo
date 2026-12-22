package main

import "fmt"

type Reading struct {
	Station string
	Celsius float64
}

func dailyHighs(readings []Reading) map[string]float64 {
	highs := make(map[string]float64)
	for _, r := range readings {
		if high, ok := highs[r.Station]; !ok || r.Celsius > high {
			highs[r.Station] = r.Celsius
		}
	}
	return highs
}

func main() {
	fmt.Println(dailyHighs([]Reading{
		{Station: "harbor", Celsius: 4.5},
		{Station: "airport", Celsius: 2.1},
		{Station: "harbor", Celsius: 7.2},
	}))
}
