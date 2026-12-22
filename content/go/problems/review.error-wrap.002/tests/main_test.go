package main

import "testing"

var phones = []string{"010-1111-1111", "010-2222-2222", "010-3333-3333"}

func TestSendAll(t *testing.T) {
	g := Gateway{Limit: 100, Wait: 300}
	sent, wait := sendAll(&g, phones)
	if sent != 3 || wait != 0 {
		t.Errorf("sendAll = %d, %d, want 3, 0", sent, wait)
	}
}

func TestSendAllStopsAtLimit(t *testing.T) {
	g := Gateway{Limit: 2, Wait: 300}
	sent, wait := sendAll(&g, phones)
	if sent != 2 || wait == 0 {
		t.Errorf("sendAll = %d, %d, want 2 and a wait", sent, wait)
	}
}

func TestSendAllGatewayDown(t *testing.T) {
	g := Gateway{Down: true}
	sent, wait := sendAll(&g, phones)
	if sent != 0 || wait != 60 {
		t.Errorf("sendAll = %d, %d, want 0, 60", sent, wait)
	}
}
