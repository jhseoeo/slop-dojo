type Send = (phone: string) => Promise<string>;

export async function sendInOrder(
  phones: string[],
  send: Send,
): Promise<string[]> {
  const receipts: string[] = [];
  for (const phone of phones) {
    receipts.push(await send(phone));
  }
  return receipts;
}
