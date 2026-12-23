package main

import (
	"fmt"
	"os"
	"strings"
)

func importDeposits(path string, record func(deposits []string) error) error {
	defer os.Remove(path)

	data, err := os.ReadFile(path)
	if err != nil {
		return fmt.Errorf("read deposits: %w", err)
	}
	err = record(strings.Fields(string(data)))
	if err != nil {
		return fmt.Errorf("record deposits: %w", err)
	}
	return nil
}

func main() {
	err := importDeposits("deposits.csv", func(deposits []string) error {
		fmt.Println(deposits)
		return nil
	})
	fmt.Println(err)
}
