use play::{Rover, Spot};

#[test]
fn one_step_east() {
    let mut rover = Rover {
        spot: Spot { east: 0, north: 0 },
        moves: 0,
    };
    assert_eq!(rover.step(3, 0), Spot { east: 3, north: 0 });
}

#[test]
fn moves_are_counted() {
    let mut rover = Rover {
        spot: Spot { east: 2, north: 1 },
        moves: 4,
    };
    rover.step(0, -1);
    assert_eq!(rover.moves, 5);
}
