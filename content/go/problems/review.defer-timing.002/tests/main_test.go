package main

import (
	"errors"
	"slices"
	"strings"
	"testing"
)

func TestAddPhotos(t *testing.T) {
	album := Album{Name: "jeju", Limit: 10, Photos: []string{"sea.jpg"}}
	var notices []string
	added, err := addPhotos(&album, []string{"cat.jpg", "sea.jpg", "sky.jpg"}, func(text string) {
		notices = append(notices, text)
	})
	if err != nil {
		t.Fatal(err)
	}
	if added != 2 {
		t.Errorf("added = %d, want 2", added)
	}
	if want := []string{"sea.jpg", "cat.jpg", "sky.jpg"}; !slices.Equal(album.Photos, want) {
		t.Errorf("photos = %v, want %v", album.Photos, want)
	}
	if len(notices) != 1 || !strings.HasSuffix(notices[0], "photos added to jeju") {
		t.Errorf("notices = %q, want one about jeju", notices)
	}
	if album.Locked {
		t.Error("album is still locked")
	}
}

func TestAddPhotosFull(t *testing.T) {
	album := Album{Name: "jeju", Limit: 1, Photos: []string{"sea.jpg"}}
	var notice string
	added, err := addPhotos(&album, []string{"cat.jpg"}, func(text string) { notice = text })
	if added != 0 || !errors.Is(err, ErrFull) {
		t.Errorf("got %d, %v, want 0, ErrFull", added, err)
	}
	if want := "0 photos added to jeju"; notice != want {
		t.Errorf("notice = %q, want %q", notice, want)
	}
	if album.Locked {
		t.Error("album is still locked")
	}
}
