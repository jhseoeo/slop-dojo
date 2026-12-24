#[derive(Clone)]
struct Lamp {
    room: u32,
    on: bool,
}

fn main() {
    let mut lamps = vec![Lamp { room: 1, on: false }, Lamp { room: 2, on: false }];

    let mut spare = lamps[0].clone();
    spare.on = true;
    println!("{} {}", spare.on, lamps[0].on);

    let last = &mut lamps[1];
    last.on = true;

    let mut room = lamps[0].room;
    room += 10;

    for lamp in &lamps {
        println!("room {}: {}", lamp.room, lamp.on);
    }
    println!("{}", room);
}
