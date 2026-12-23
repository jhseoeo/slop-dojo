interface Slot {
  court: number;
  hour: number;
}

export function book(booked: Slot[], slot: Slot): boolean {
  const taken = booked.some(
    (b) => b.court === slot.court && b.hour === slot.hour,
  );
  if (taken) {
    return false;
  }
  booked.push(slot);
  return true;
}
