package main

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestFailedFileIsKept(t *testing.T) {
	path := filepath.Join(t.TempDir(), "deposits.csv")
	if err := os.WriteFile(path, []byte("mina,30000\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	err := importDeposits(path, func([]string) error { return errors.New("ledger is closed") })
	if err == nil {
		t.Fatal("importDeposits reported success")
	}
	if _, err := os.Stat(path); err != nil {
		t.Errorf("nothing left to run again in the morning: %v", err)
	}
}
