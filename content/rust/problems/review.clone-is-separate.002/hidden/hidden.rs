use play::{Rover, Spot};

#[test]
fn the_next_step_starts_where_the_last_one_ended() {
    let mut rover = Rover {
        spot: Spot { east: 0, north: 0 },
        moves: 0,
    };
    assert_eq!(rover.step(3, 0), Spot { east: 3, north: 0 });
    assert_eq!(rover.step(0, 2), Spot { east: 3, north: 2 });
    assert_eq!(rover.step(-1, 0), Spot { east: 2, north: 2 });
    assert_eq!(rover.spot, Spot { east: 2, north: 2 });
    assert_eq!(rover.moves, 3);
}
