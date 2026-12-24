#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Spot {
    pub east: i32,
    pub north: i32,
}

pub struct Rover {
    pub spot: Spot,
    pub moves: u32,
}

impl Rover {
    pub fn step(&mut self, east: i32, north: i32) -> Spot {
        let mut spot = self.spot;
        spot.east += east;
        spot.north += north;
        self.moves += 1;
        self.spot = spot;
        spot
    }
}
