#[derive(Clone)]
struct Cup {
    ml: u32,
}

fn pour(cup: &mut Cup) {
    cup.ml += 100;
}

fn main() {
    let mut cups = vec![Cup { ml: 0 }, Cup { ml: 0 }];
    pour(&mut cups[0]);

    let mut extra = cups[0].clone();
    pour(&mut extra);
    pour(&mut cups[1]);

    for cup in &cups {
        print!("{} ", cup.ml);
    }
    println!("{}", extra.ml);
}
