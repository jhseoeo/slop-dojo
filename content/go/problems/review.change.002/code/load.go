package main

import "errors"

// load gets every sheet and puts them on one chart.
func load(office Office, names []string) (*Chart, error) {
	chart := &Chart{depths: map[string]int{}}
	done := make(chan error, len(names))
	for _, name := range names {
		go func() {
			depths, err := office.download(name)
			if err == nil {
				chart.lay(depths)
			}
			done <- err
		}()
	}
	for range names {
		err := <-done
		if errors.Is(err, errNoSheet) {
			continue
		}
		if err != nil {
			return nil, err
		}
	}
	return chart, nil
}
