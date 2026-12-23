interface Poll {
  voted: Set<string>;
  yes: number;
  no: number;
}

type CheckHome = (home: string) => Promise<boolean>;

export async function vote(
  poll: Poll,
  home: string,
  agree: boolean,
  checkHome: CheckHome,
): Promise<string> {
  const known = await checkHome(home);
  if (!known) {
    return "unknown home";
  }
  if (poll.voted.has(home)) {
    return "already voted";
  }
  poll.voted.add(home);
  if (agree) {
    poll.yes += 1;
  } else {
    poll.no += 1;
  }
  return "counted";
}
