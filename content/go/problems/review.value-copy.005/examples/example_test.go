package main

import (
	"fmt"
	"testing"
)

func TestExample(t *testing.T) {
	var o Order
	addItem(&o, "teapot", 24000)
	if err := addGiftWrap(&o, "teapot", 2000); err != nil {
		t.Fatal(err)
	}
	fmt.Printf("> %s, gift: %v\n", o.Items[0].Name, o.Items[0].Gift)
}
