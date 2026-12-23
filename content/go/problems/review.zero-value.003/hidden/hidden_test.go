package main

import "testing"

func TestUpdateProfileKeepsOmittedFields(t *testing.T) {
	current := Profile{ID: 7, Name: "mina", Bio: "hello", Newsletter: true}
	for _, tt := range []struct {
		body string
		want Profile
	}{
		{`{"name": "Mina Kim"}`, Profile{ID: 7, Name: "Mina Kim", Bio: "hello", Newsletter: true}},
		{`{"bio": ""}`, Profile{ID: 7, Name: "mina", Bio: "", Newsletter: true}},
	} {
		got, err := updateProfile(current, []byte(tt.body))
		if err != nil {
			t.Fatal(err)
		}
		if got != tt.want {
			t.Errorf("updateProfile with %s = %+v, want %+v", tt.body, got, tt.want)
		}
	}
}
