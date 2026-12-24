#[derive(Debug, Clone, PartialEq)]
pub struct Chair {
    pub id: u32,
    pub in_use: bool,
    pub trips: u32,
}

pub fn give_back(chairs: &mut [Chair], id: u32) -> Option<Chair> {
    let mut all = chairs.to_vec();
    let chair = all.iter_mut().find(|c| c.id == id)?;
    chair.in_use = false;
    chair.trips += 1;
    Some(chair.clone())
}
