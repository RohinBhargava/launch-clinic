//! Generated private compiler host; edit controller contracts and domain schemas.
#[path = "../../domain/schemas/mod.rs"]
pub mod schemas;
pub mod domain {
    pub use crate::schemas;
}
forklaunch_core::contract::controller_contract!(estimates, "../../api/controllers/estimates.rs");
forklaunch_core::contract::controller_contract!(health, "../../api/controllers/health.rs");

pub fn routes() -> Vec<forklaunch_core::contract::RouteContract> {
    let mut routes = Vec::new();
    routes.extend(estimates::contract::registry().routes().iter().cloned());
    routes.extend(health::contract::registry().routes().iter().cloned());
    routes
}
pub fn registry() -> forklaunch_core::contract::ContractRegistry {
    let mut registry = forklaunch_core::contract::ContractRegistry::for_service(
        forklaunch_core::contract::ServiceContract::new("pricing", env!("CARGO_PKG_VERSION")),
    );
    for route in routes() {
        registry.register(route);
    }
    registry
}
pub fn binding_manifest()
-> Result<Vec<forklaunch_core::contract::assembly::BindingDeclaration>, String> {
    let mut declarations = Vec::new();
    declarations.extend(estimates::contract::binding_manifest()?);
    declarations.extend(health::contract::binding_manifest()?);
    Ok(declarations)
}
