package main

import (
	"encoding/json"
	"fmt"
)

type Profile struct {
	ID         int    `json:"id"`
	Name       string `json:"name"`
	Bio        string `json:"bio"`
	Newsletter bool   `json:"newsletter"`
}

func updateProfile(current Profile, body []byte) (Profile, error) {
	var updated Profile
	if err := json.Unmarshal(body, &updated); err != nil {
		return current, fmt.Errorf("decode profile: %w", err)
	}
	updated.ID = current.ID
	return updated, nil
}

func main() {
	current := Profile{ID: 7, Name: "mina", Bio: "hello", Newsletter: true}
	body := []byte(`{"name": "Mina Kim", "bio": "Seoul", "newsletter": false}`)
	fmt.Println(updateProfile(current, body))
}
