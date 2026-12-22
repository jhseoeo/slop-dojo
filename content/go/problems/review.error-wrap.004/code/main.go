package main

import (
	"errors"
	"fmt"
	"slices"
	"sort"
	"strings"
)

var ErrFormat = errors.New("unsupported format")

type Video struct {
	File string
	Tags []string
}

type Storage struct {
	Locked bool
	Temp   map[string]bool
	Videos []Video
}

func convert(s *Storage, file, temp string) error {
	s.Temp[temp] = true
	if !strings.HasSuffix(file, ".mp4") && !strings.HasSuffix(file, ".mov") {
		return ErrFormat
	}
	return nil
}

func removeTemp(s *Storage, temp string) error {
	if s.Locked {
		return errors.New("storage locked")
	}
	delete(s.Temp, temp)
	return nil
}

func upload(s *Storage, v Video) error {
	temp := v.File + ".tmp"
	err := convert(s, v.File, temp)
	rmErr := removeTemp(s, temp)
	if rmErr != nil {
		return fmt.Errorf("remove %s: %w", temp, rmErr)
	}
	if err != nil {
		return fmt.Errorf("convert %s: %w", v.File, err)
	}
	tags := slices.Clone(v.Tags)
	sort.Slice(tags, func(i, j int) bool { return tags[i] < tags[j] })
	s.Videos = append(s.Videos, Video{File: v.File, Tags: tags})
	return nil
}

func message(err error) string {
	if err == nil {
		return "uploaded"
	}
	if errors.Is(err, ErrFormat) {
		return "pick another file"
	}
	return "try again later"
}

func main() {
	s := Storage{Temp: map[string]bool{}}
	err := upload(&s, Video{File: "cat.mp4", Tags: []string{"pet", "cat"}})
	fmt.Println(message(err), s.Videos)
}
