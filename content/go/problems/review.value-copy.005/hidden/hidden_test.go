package main

import "testing"

func TestAddGiftWrapMarksAnyOrderSize(t *testing.T) {
	names := []string{"mug", "pen", "notebook", "lamp", "tray"}
	for n := 1; n <= len(names); n++ {
		var o Order
		for _, name := range names[:n] {
			addItem(&o, name, 1000)
		}
		if err := addGiftWrap(&o, "mug", 1500); err != nil {
			t.Fatal(err)
		}
		if !o.Items[0].Gift {
			t.Errorf("order of %d: mug is not marked as a gift", n)
		}
	}
}
