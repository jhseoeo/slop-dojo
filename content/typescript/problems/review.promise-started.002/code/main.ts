interface Drone {
  measureWind(): Promise<number>;
  takeOff(): Promise<string>;
}

export async function sendMedicine(drone: Drone): Promise<string> {
  const flight = drone.takeOff();
  const wind = await drone.measureWind();
  if (wind > 10) {
    return "too windy";
  }
  return await flight;
}
