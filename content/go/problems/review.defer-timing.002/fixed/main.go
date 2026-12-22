package main

import (
	"errors"
	"fmt"
	"slices"
)

var ErrFull = errors.New("album is full")

type Album struct {
	Name   string
	Limit  int
	Locked bool
	Photos []string
}

func addPhotos(album *Album, photos []string, notify func(string)) (int, error) {
	added := 0
	defer func() {
		notify(fmt.Sprintf("%d photos added to %s", added, album.Name))
	}()

	album.Locked = true
	defer func() { album.Locked = false }()

	for _, photo := range photos {
		if slices.Contains(album.Photos, photo) {
			continue
		}
		if len(album.Photos) >= album.Limit {
			return added, fmt.Errorf("add %s: %w", photo, ErrFull)
		}
		album.Photos = append(album.Photos, photo)
		added++
	}
	return added, nil
}

func main() {
	album := Album{Name: "jeju", Limit: 100, Photos: []string{"sea.jpg"}}
	added, err := addPhotos(&album, []string{"sea.jpg", "cat.jpg"}, func(text string) {
		fmt.Println("notice:", text)
	})
	fmt.Println(added, err)
}
