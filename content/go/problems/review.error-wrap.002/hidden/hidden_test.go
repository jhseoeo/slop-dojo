package main

import (
	"bytes"
	"log"
	"os"
	"strings"
	"testing"
)

func TestSendAllWaitsAsTold(t *testing.T) {
	g := Gateway{Limit: 1, Wait: 300}
	_, wait := sendAll(&g, []string{"010-1111-1111", "010-2222-2222"})
	if wait != 300 {
		t.Errorf("wait after hitting the limit = %d, want 300", wait)
	}
}

func TestSendAllLogsTheNumber(t *testing.T) {
	var logged bytes.Buffer
	log.SetOutput(&logged)
	defer log.SetOutput(os.Stderr)
	g := Gateway{Limit: 1, Wait: 300}
	sendAll(&g, []string{"010-1111-1111", "010-2222-2222"})
	if !strings.Contains(logged.String(), "010-2222-2222") {
		t.Errorf("log = %q, want the number that failed", logged.String())
	}
}
