interface Screen {
  pill: string;
  dose: string;
}

type FetchDose = (pill: string) => Promise<string>;

export async function openPill(
  screen: Screen,
  pill: string,
  fetchDose: FetchDose,
): Promise<void> {
  screen.pill = pill;
  screen.dose = "loading";
  const dose = await fetchDose(pill);
  if (screen.pill === pill) {
    screen.dose = dose;
  }
}
