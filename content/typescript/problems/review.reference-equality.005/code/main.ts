interface Track {
  title: string;
  artist: string;
}

export function addTrack(
  list: Track[],
  title: string,
  artist: string,
): Track[] {
  return [...list, { title, artist }];
}

export function removeTrack(list: Track[], picked: Track): Track[] {
  return list.filter((track) => track !== picked);
}
