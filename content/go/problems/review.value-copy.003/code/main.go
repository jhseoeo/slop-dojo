package main

import "fmt"

type Plan struct {
	Name   string
	Price  int
	Limits map[string]int
}

func trialPlan(plan Plan) Plan {
	plan.Name += " trial"
	plan.Price = 0
	plan.Limits["members"] = 2
	return plan
}

func main() {
	pro := Plan{
		Name:   "pro",
		Price:  19000,
		Limits: map[string]int{"members": 20, "projects": 50},
	}
	fmt.Println(trialPlan(pro))
}
