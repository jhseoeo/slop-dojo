#[derive(Debug, Clone, PartialEq)]
pub struct Chair {
    pub id: u32,
    pub in_use: bool,
    pub trips: u32,
}

pub fn give_back(chairs: &mut [Chair], id: u32) -> Option<Chair> {
    let mut chair = chairs.iter().find(|c| c.id == id)?.clone();
    chair.in_use = false;
    chair.trips += 1;
    Some(chair)
}
