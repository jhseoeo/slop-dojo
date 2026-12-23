package main

// Line is the people waiting for a ride, first come first served.
type Line struct {
	waiting []string
}

func (l *Line) join(name string) {
	l.waiting = append(l.waiting, name)
}

// next takes up to n people from the front of the line.
func (l *Line) next(n int) []string {
	n = min(n, len(l.waiting))
	riders := l.waiting[:n]
	l.waiting = l.waiting[n:]
	return riders
}
