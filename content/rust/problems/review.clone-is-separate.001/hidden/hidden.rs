use play::{Locker, Pool};

fn locker(number: u32, owner: Option<&str>) -> Locker {
    Locker {
        number,
        owner: owner.map(String::from),
    }
}

#[test]
fn two_guests_get_two_lockers() {
    let mut pool = Pool {
        lockers: vec![locker(1, None), locker(2, None)],
    };
    let first = pool.empty().unwrap();
    assert_eq!(pool.assign(first, "Mina"), locker(1, Some("Mina")));
    let second = pool.empty().unwrap();
    assert_eq!(pool.assign(second, "Joon"), locker(2, Some("Joon")));
    assert_eq!(pool.empty(), None);
}
