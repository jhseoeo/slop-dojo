package main

import "testing"

func TestUploadUnsupportedWhileLocked(t *testing.T) {
	s := Storage{Locked: true, Temp: map[string]bool{}}
	err := upload(&s, Video{File: "cat.gif"})
	if got := message(err); got != "pick another file" {
		t.Errorf("message = %q, want %q", got, "pick another file")
	}
}
