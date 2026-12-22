package main

import "testing"

func TestSendAllWaitsAsTold(t *testing.T) {
	g := Gateway{Limit: 1, Wait: 300}
	_, wait := sendAll(&g, []string{"010-1111-1111", "010-2222-2222"})
	if wait != 300 {
		t.Errorf("wait after hitting the limit = %d, want 300", wait)
	}
}
