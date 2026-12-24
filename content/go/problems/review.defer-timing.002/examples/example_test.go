package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	album := Album{Name: "jeju", Limit: 10, Photos: []string{"sea.jpg"}}
	var notice string
	photos := []string{"sea.jpg", "cat.jpg"}
	if _, err := addPhotos(&album, photos, func(text string) { notice = text }); err != nil {
		t.Fatal(err)
	}
	fmt.Println(">", notice)
}
