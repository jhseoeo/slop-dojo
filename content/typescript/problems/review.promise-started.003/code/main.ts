type Unlock = () => Promise<string>;

export async function openLocker(unlock: Unlock): Promise<string> {
  const opening = unlock();
  for (let tries = 1; tries <= 3; tries++) {
    try {
      return await opening;
    } catch {
      console.log("failed", tries);
    }
  }
  return "call the office";
}
