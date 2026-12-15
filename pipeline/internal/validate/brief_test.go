package validate

import (
	"context"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func briefResult(t *testing.T, id string) Result {
	t.Helper()
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-brief", id))
	return ValidateProblem(context.Background(), reviewEnv, p)
}

func TestBriefOK(t *testing.T) {
	r := briefResult(t, "brief.nil-map-write.001")
	if len(r.Findings) != 0 {
		t.Fatalf("findings: %+v", r.Findings)
	}
	if !r.NeedsHumanReview {
		t.Error("a brief always needs a human to read its conditions")
	}
}

func TestBriefCodeDoesNotBuild(t *testing.T) {
	r := briefResult(t, "brief.nil-map-write.002")
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) || !strings.Contains(r.Findings[0].Message, "undefinedThing") {
		t.Fatalf("findings: %+v", r.Findings)
	}
}

func TestBriefNilSpec(t *testing.T) {
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-brief", "brief.nil-map-write.001"))
	p.Brief = nil
	r := ValidateProblem(context.Background(), reviewEnv, p)
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) {
		t.Fatalf("codes = %v", got)
	}
}

func TestBriefCodeForbiddenImport(t *testing.T) {
	r := briefResult(t, "brief.nil-map-write.003")
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_IMPORT"}) || !strings.Contains(r.Findings[0].Message, "example.com/x") {
		t.Fatalf("findings: %+v", r.Findings)
	}
}
