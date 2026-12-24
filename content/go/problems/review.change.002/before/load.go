package main

import "errors"

// load gets every sheet and puts them on one chart.
func load(office Office, names []string) (*Chart, error) {
	chart := &Chart{depths: map[string]int{}}
	for _, name := range names {
		depths, err := office.download(name)
		if errors.Is(err, errNoSheet) {
			continue
		}
		if err != nil {
			return nil, err
		}
		chart.lay(depths)
	}
	return chart, nil
}
