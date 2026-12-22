package main

import "testing"

func TestUpdateProfileKeepsOmittedFields(t *testing.T) {
	current := Profile{ID: 7, Name: "mina", Bio: "hello", Newsletter: true}
	got, err := updateProfile(current, []byte(`{"name": "Mina Kim"}`))
	if err != nil {
		t.Fatal(err)
	}
	if want := (Profile{ID: 7, Name: "Mina Kim", Bio: "hello", Newsletter: true}); got != want {
		t.Errorf("updateProfile = %+v, want %+v", got, want)
	}
}
