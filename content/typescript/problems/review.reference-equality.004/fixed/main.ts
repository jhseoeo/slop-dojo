interface Home {
  dong: number;
  ho: number;
}

export function visitText(route: Home[], home: Home): string {
  const ahead = route.findIndex(
    (stop) => stop.dong === home.dong && stop.ho === home.ho,
  );
  if (ahead === -1) {
    return "no visit today";
  }
  return `${ahead} ahead of you`;
}
