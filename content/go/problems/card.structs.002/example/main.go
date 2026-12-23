package main

import "fmt"

type Account struct {
	Owner   string
	Balance int
	Perks   map[string]bool
}

func main() {
	mina := Account{Owner: "mina", Balance: 100, Perks: map[string]bool{}}

	saved := mina
	saved.Balance = 0
	saved.Perks["vip"] = true
	fmt.Println(mina.Balance, mina.Perks["vip"])
}
