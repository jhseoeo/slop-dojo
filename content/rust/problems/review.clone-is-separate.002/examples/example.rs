use play::{Rover, Spot};

#[test]
fn example() {
    let mut rover = Rover {
        spot: Spot { east: 0, north: 0 },
        moves: 0,
    };
    for (east, north) in [(3, 0), (0, 2)] {
        let spot = rover.step(east, north);
        println!("> east {}, north {}", spot.east, spot.north);
    }
}
