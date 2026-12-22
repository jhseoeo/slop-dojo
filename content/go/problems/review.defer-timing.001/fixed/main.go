package main

import "fmt"

type Store struct {
	Name   string
	Paused bool
	Stock  int
}

func (s *Store) Pause() {
	s.Paused = true
}

func (s *Store) Resume() {
	s.Paused = false
}

// recount sets the stock of each store to the number that count reports.
func recount(stores []*Store, count func(name string) (int, error)) error {
	for _, s := range stores {
		if err := recountOne(s, count); err != nil {
			return err
		}
	}
	return nil
}

func recountOne(s *Store, count func(name string) (int, error)) error {
	s.Pause()
	defer s.Resume()

	n, err := count(s.Name)
	if err != nil {
		return fmt.Errorf("count %s: %w", s.Name, err)
	}
	s.Stock = n
	return nil
}

func main() {
	stores := []*Store{{Name: "seoul", Stock: 40}, {Name: "busan", Stock: 25}}
	err := recount(stores, func(name string) (int, error) { return 30, nil })
	fmt.Println(stores[0].Stock, stores[1].Stock, err)
}
