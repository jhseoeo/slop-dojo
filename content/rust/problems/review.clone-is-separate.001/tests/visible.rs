use play::{Locker, Pool};

fn locker(number: u32, owner: Option<&str>) -> Locker {
    Locker {
        number,
        owner: owner.map(String::from),
    }
}

#[test]
fn the_locker_has_the_guest_name() {
    let mut pool = Pool {
        lockers: vec![locker(1, None), locker(2, None)],
    };
    assert_eq!(pool.assign(0, "Mina"), locker(1, Some("Mina")));
}

#[test]
fn the_first_empty_locker_is_found() {
    let pool = Pool {
        lockers: vec![locker(1, Some("Mina")), locker(2, None)],
    };
    assert_eq!(pool.empty(), Some(1));
}
