package main

import (
	"fmt"
	"strings"
	"testing"
)

func TestExample(t *testing.T) {
	album := Album{Name: "jeju", Limit: 10}
	var notice string
	photos := []string{"cat.jpg", "sea.jpg", "sky.jpg"}
	if _, err := addPhotos(&album, photos, func(text string) { notice = text }); err != nil {
		t.Fatal(err)
	}
	fmt.Println(">", strings.Join(album.Photos, ", "))
	fmt.Println(">", notice)
}
