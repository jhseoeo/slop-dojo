package main

import "errors"

// load gets every sheet and puts them on one chart.
func load(office Office, names []string) (*Chart, error) {
	chart := &Chart{depths: map[string]int{}}
	sheets := make([]map[string]int, len(names))
	done := make(chan error, len(names))
	for i, name := range names {
		go func() {
			depths, err := office.download(name)
			sheets[i] = depths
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
	for _, sheet := range sheets {
		chart.lay(sheet)
	}
	return chart, nil
}
