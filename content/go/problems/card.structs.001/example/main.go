package main

import "fmt"

type Account struct {
	Owner   string
	Balance int
}

func addBonus(a Account) {
	a.Balance += 10
	fmt.Println("in addBonus:", a.Balance)
}

func addBonusTo(a *Account) {
	a.Balance += 10
}

func main() {
	mina := Account{Owner: "mina", Balance: 100}

	addBonus(mina)
	fmt.Println(mina.Balance)

	addBonusTo(&mina)
	fmt.Println(mina.Balance)
}
