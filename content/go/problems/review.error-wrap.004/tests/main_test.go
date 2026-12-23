package main

import (
	"slices"
	"testing"
)

func TestUpload(t *testing.T) {
	s := Storage{Temp: map[string]bool{}}
	err := upload(&s, Video{File: "cat.mp4", Tags: []string{"pet", "cat", "nap"}})
	if got := message(err); got != "uploaded" {
		t.Errorf("message = %q, want %q", got, "uploaded")
	}
	if len(s.Videos) != 1 || !slices.Equal(s.Videos[0].Tags, []string{"cat", "nap", "pet"}) {
		t.Errorf("videos = %v", s.Videos)
	}
}

func TestUploadUnsupported(t *testing.T) {
	s := Storage{Temp: map[string]bool{}}
	err := upload(&s, Video{File: "cat.gif"})
	if got := message(err); got != "pick another file" {
		t.Errorf("message = %q, want %q", got, "pick another file")
	}
	if len(s.Temp) != 0 {
		t.Errorf("temp files left: %v", s.Temp)
	}
}

func TestRemoveTempLocked(t *testing.T) {
	s := Storage{Locked: true, Temp: map[string]bool{"cat.mp4.tmp": true}}
	if err := removeTemp(&s, "cat.mp4.tmp"); err == nil {
		t.Error("want an error while the storage is locked")
	}
}
