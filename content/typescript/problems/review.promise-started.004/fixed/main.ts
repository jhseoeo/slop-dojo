interface TowCompany {
  call(): Promise<string>;
  cancel(): Promise<void>;
}

export async function findDriver(
  near: TowCompany,
  far: TowCompany,
  fiveMinutes: () => Promise<string>,
): Promise<string> {
  const answer = await Promise.race([near.call(), fiveMinutes()]);
  if (answer === "late") {
    await near.cancel();
    return await far.call();
  }
  return answer;
}
