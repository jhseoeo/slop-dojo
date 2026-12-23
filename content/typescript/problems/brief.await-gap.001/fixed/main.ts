interface Form {
  won: number;
  sent?: Promise<void>;
}

type Send = (won: number) => Promise<void>;

export async function donate(form: Form, send: Send): Promise<void> {
  form.sent ??= send(form.won);
  try {
    await form.sent;
  } catch (error) {
    form.sent = undefined;
    throw error;
  }
}
