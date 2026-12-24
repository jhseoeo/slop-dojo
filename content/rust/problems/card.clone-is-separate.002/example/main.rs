struct Lamp {
    room: u32,
    on: bool,
}

fn turn_on(lamp: &mut Lamp) {
    lamp.on = true;
}

fn main() {
    let mut lamps = vec![Lamp { room: 1, on: false }, Lamp { room: 2, on: false }];
    turn_on(&mut lamps[0]);

    let last = &mut lamps[1];
    last.room = 5;

    for lamp in &lamps {
        println!("room {}: {}", lamp.room, lamp.on);
    }
}
