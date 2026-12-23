interface Visit {
  time: string;
  helper: string | null;
}

interface VisitChange {
  time?: string;
  helper?: string | null;
}

export function changeVisit(visit: Visit, change: VisitChange): Visit {
  return {
    time: change.time ?? visit.time,
    helper: change.helper === undefined ? visit.helper : change.helper,
  };
}
