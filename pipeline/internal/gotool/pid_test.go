package gotool

import (
	"strconv"
	"syscall"
)

func pidAlive(s string) bool {
	pid, err := strconv.Atoi(s)
	if err != nil {
		return false
	}
	return syscall.Kill(pid, 0) == nil
}
