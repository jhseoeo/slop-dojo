use play::{Locker, Pool};

fn locker(number: u32, owner: Option<&str>) -> Locker {
    Locker {
        number,
        owner: owner.map(String::from),
    }
}

#[test]
fn example() {
    let mut pool = Pool {
        lockers: vec![locker(1, None), locker(2, None)],
    };
    for guest in ["Mina", "Joon"] {
        let i = pool.empty().unwrap();
        println!("> {}", pool.assign(i, guest).number);
    }
}
