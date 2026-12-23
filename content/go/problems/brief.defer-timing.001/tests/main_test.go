package main

import (
	"errors"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

func depositFile(t *testing.T) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "deposits.csv")
	if err := os.WriteFile(path, []byte("mina,30000\njoon,12000\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	return path
}

func TestImportDeposits(t *testing.T) {
	path := depositFile(t)
	var ledger []string
	err := importDeposits(path, func(deposits []string) error {
		ledger = append(ledger, deposits...)
		return nil
	})
	if want := []string{"mina,30000", "joon,12000"}; err != nil || !slices.Equal(ledger, want) {
		t.Errorf("importDeposits = %v, ledger %v, want %v", err, ledger, want)
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Errorf("the file is still there: %v", err)
	}
}

func TestImportDepositsFails(t *testing.T) {
	closed := errors.New("ledger is closed")
	err := importDeposits(depositFile(t), func([]string) error { return closed })
	if !errors.Is(err, closed) {
		t.Errorf("importDeposits = %v, want %v", err, closed)
	}
}
