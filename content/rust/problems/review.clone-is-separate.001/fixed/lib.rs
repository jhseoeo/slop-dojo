#[derive(Debug, Clone, PartialEq)]
pub struct Locker {
    pub number: u32,
    pub owner: Option<String>,
}

pub struct Pool {
    pub lockers: Vec<Locker>,
}

impl Pool {
    pub fn empty(&self) -> Option<usize> {
        self.lockers.iter().position(|item| item.owner.is_none())
    }

    pub fn assign(&mut self, i: usize, name: &str) -> Locker {
        let locker = &mut self.lockers[i];
        locker.owner = Some(name.to_string());
        locker.clone()
    }
}
