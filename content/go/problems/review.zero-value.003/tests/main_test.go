package main

import "testing"

func TestUpdateProfile(t *testing.T) {
	current := Profile{ID: 7, Name: "mina", Bio: "hello", Newsletter: true}
	got, err := updateProfile(current, []byte(`{"id": 99, "name": "Mina Kim", "bio": "Seoul", "newsletter": false}`))
	if err != nil {
		t.Fatal(err)
	}
	if want := (Profile{ID: 7, Name: "Mina Kim", Bio: "Seoul"}); got != want {
		t.Errorf("updateProfile = %+v, want %+v", got, want)
	}
}

func TestUpdateProfileBadJSON(t *testing.T) {
	current := Profile{ID: 7, Name: "mina"}
	got, err := updateProfile(current, []byte(`{`))
	if err == nil {
		t.Error("updateProfile returned no error for broken JSON")
	}
	if got != current {
		t.Errorf("updateProfile = %+v, want the profile unchanged", got)
	}
}
