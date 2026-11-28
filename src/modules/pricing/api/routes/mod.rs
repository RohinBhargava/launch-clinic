pub mod estimates;
pub mod health;

use crate::registrations::AppState;
use forklaunch_axum::native::Router;
pub fn router() -> Result<Router<AppState>, String> {
    let router = forklaunch_axum::native::ContractRouter::new(contracts::registry());
    let router = estimates::mount(router)?;
    let router = health::mount(router)?;
    router.finish()
}
