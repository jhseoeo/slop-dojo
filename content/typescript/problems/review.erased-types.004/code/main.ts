interface Room {
  title: string;
  notice: string;
  seats: number;
}

interface RoomChange {
  title?: string;
  notice?: string;
}

export function editRoom(room: Room, body: string): Room {
  const change = JSON.parse(body) as RoomChange;
  return { ...room, ...change };
}
