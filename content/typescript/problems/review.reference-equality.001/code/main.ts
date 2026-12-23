interface Slot {
  court: number;
  hour: number;
}

export function book(booked: Slot[], slot: Slot): boolean {
  if (booked.includes(slot)) {
    return false;
  }
  booked.push(slot);
  return true;
}
