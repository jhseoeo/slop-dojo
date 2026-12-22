package main

import "testing"

func TestAddPhotosNoticeCount(t *testing.T) {
	album := Album{Name: "jeju", Limit: 2}
	var notice string
	notify := func(text string) { notice = text }
	addPhotos(&album, []string{"cat.jpg"}, notify)
	if want := "1 photos added to jeju"; notice != want {
		t.Errorf("notice = %q, want %q", notice, want)
	}
	addPhotos(&album, []string{"sea.jpg", "sky.jpg"}, notify)
	if want := "1 photos added to jeju"; notice != want {
		t.Errorf("notice after the album filled up = %q, want %q", notice, want)
	}
}
