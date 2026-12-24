use play::{give_back, Chair};

#[test]
fn the_returned_chair_is_free() {
    let mut chairs = [Chair {
        id: 7,
        in_use: true,
        trips: 2,
    }];
    assert_eq!(
        give_back(&mut chairs, 7),
        Some(Chair {
            id: 7,
            in_use: false,
            trips: 3
        })
    );
}

#[test]
fn an_unknown_number() {
    assert_eq!(give_back(&mut [], 7), None);
}
