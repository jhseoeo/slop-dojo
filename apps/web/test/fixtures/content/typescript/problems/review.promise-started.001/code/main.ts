type Send = (phone: string) => Promise<string>;

export async function sendInOrder(
  phones: string[],
  send: Send,
): Promise<string[]> {
  const sending = phones.map((phone) => send(phone));
  const receipts: string[] = [];
  for (const receipt of sending) {
    receipts.push(await receipt);
  }
  return receipts;
}
