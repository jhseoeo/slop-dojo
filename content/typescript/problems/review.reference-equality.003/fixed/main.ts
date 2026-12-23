interface Look {
  brightness: number;
  contrast: number;
}

export function brighten(now: Look, by: number): Look {
  return { ...now, brightness: now.brightness + by };
}

export function asksToSave(opened: Look, now: Look): boolean {
  return (
    now.brightness !== opened.brightness || now.contrast !== opened.contrast
  );
}
