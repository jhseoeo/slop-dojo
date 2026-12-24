fn send(names: Vec<String>) {
    println!("sent {}", names.len());
}

fn count(names: &[String]) -> usize {
    names.len()
}

fn main() {
    let names = vec![String::from("Mina"), String::from("Joon")];
    println!("{}", count(&names));
    println!("{}", names[0]);
    send(names);
}
