interface Show {
  title: string;
  startsAt: string;
  fee: number;
}

interface Billing {
  title: string;
  startsAt: string;
}

function boardLine(show: Billing): string {
  return `${show.startsAt} ${show.title}`;
}

export function boardJson(body: string): string {
  const shows = JSON.parse(body) as Show[];
  shows.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const lines = shows.map((show) => boardLine(show));
  return JSON.stringify({ lines });
}
