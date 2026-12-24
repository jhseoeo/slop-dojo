package main

import "errors"

// Office answers with the depth in meters at each spot on a sheet.
type Office func(name string) (map[string]int, error)

var errNoSheet = errors.New("no such sheet")

func (o Office) download(name string) (map[string]int, error) {
	depths, err := o(name)
	if err != nil {
		return nil, err
	}
	return depths, nil
}
