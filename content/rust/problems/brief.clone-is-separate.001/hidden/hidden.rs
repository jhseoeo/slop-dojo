use play::{give_back, Chair};

#[test]
fn the_desk_can_lend_the_chair_again() {
    let mut chairs = [
        Chair {
            id: 7,
            in_use: true,
            trips: 2,
        },
        Chair {
            id: 8,
            in_use: true,
            trips: 0,
        },
    ];
    give_back(&mut chairs, 7);
    let free: Vec<u32> = chairs.iter().filter(|c| !c.in_use).map(|c| c.id).collect();
    assert_eq!(free, [7]);
    give_back(&mut chairs, 7);
    assert_eq!(chairs[0].trips, 4);
}
