package main

import (
	"errors"
	"fmt"
	"log"
)

type LimitError struct {
	Seconds int
}

func (e *LimitError) Error() string {
	return "too many messages"
}

type Gateway struct {
	Down  bool
	Limit int
	Wait  int
	Sent  []string
}

func post(g *Gateway, phone string) error {
	if g.Down {
		return errors.New("gateway down")
	}
	if len(g.Sent) >= g.Limit {
		return &LimitError{Seconds: g.Wait}
	}
	g.Sent = append(g.Sent, phone)
	return nil
}

func sendSMS(g *Gateway, phone string) error {
	err := post(g, phone)
	if err != nil {
		return fmt.Errorf("send to %s: %w", phone, err)
	}
	return nil
}

func sendAll(g *Gateway, phones []string) (int, int) {
	for i, phone := range phones {
		err := sendSMS(g, phone)
		if err != nil {
			log.Println(err)
			var limit *LimitError
			if errors.As(err, &limit) {
				return i, limit.Seconds
			}
			return i, 60
		}
	}
	return len(phones), 0
}

func main() {
	g := Gateway{Limit: 100, Wait: 300}
	sent, wait := sendAll(&g, []string{"010-1234-5678", "010-8765-4321"})
	fmt.Println(sent, wait)
}
