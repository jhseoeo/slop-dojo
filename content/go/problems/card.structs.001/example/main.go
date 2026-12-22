package main

import "fmt"

type Account struct {
	Owner   string
	Balance int
	Perks   map[string]bool
}

func addBonus(a Account) {
	a.Balance += 10
	fmt.Println("in addBonus:", a.Balance)
}

func addBonusTo(a *Account) {
	a.Balance += 10
}

func main() {
	mina := Account{Owner: "mina", Balance: 100, Perks: map[string]bool{}}

	addBonus(mina)
	fmt.Println(mina.Balance)

	addBonusTo(&mina)
	fmt.Println(mina.Balance)

	saved := mina
	saved.Balance = 0
	saved.Perks["vip"] = true
	fmt.Println(mina.Balance, mina.Perks["vip"])
}
