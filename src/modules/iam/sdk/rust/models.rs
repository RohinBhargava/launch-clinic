use std::fmt;
use std::collections::BTreeMap;
use forklaunch_universal_sdk as runtime;
pub use runtime::{SdkError, SdkAuth, HmacSigner, SdkResponseWithHeaders};
pub type SdkRequest = runtime::SdkRequest;
fn deserialize_optional_field<'de, D, T>(deserializer: D) -> Result<Option<T>, D::Error>
where
    D: ::serde::Deserializer<'de>,
    T: ::serde::Deserialize<'de>,
{
    T::deserialize(deserializer).map(::std::option::Option::Some)
}
fn deserialize_required_field<'de, D, T>(deserializer: D) -> Result<T, D::Error>
where
    D: ::serde::Deserializer<'de>,
    T: ::serde::Deserialize<'de>,
{
    T::deserialize(deserializer)
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
#[serde(deny_unknown_fields)]
pub struct ComplianceEraseUserDataParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "userId")]
    pub user_id: ComplianceEraseUserDataParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct ComplianceEraseUserDataResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "entitiesAffected")]
    pub entities_affected: Vec<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "recordsDeleted")]
    pub records_deleted: f64,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
#[serde(deny_unknown_fields)]
pub struct ComplianceExportUserDataParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "userId")]
    pub user_id: ComplianceExportUserDataParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct ComplianceExportUserDataResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "entities")]
    pub entities: BTreeMap<String, ::serde_json::Value>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "userId")]
    pub user_id: String,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct DemoSeedDemoRequestBody {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "restore")]
    pub restore: Option<bool>,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct DemoSeedDemoResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "clinicsCreated")]
    pub clinics_created: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "invitationsRemoved")]
    pub invitations_removed: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "membershipsAdded")]
    pub memberships_added: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "membershipsRemoved")]
    pub memberships_removed: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "organizations")]
    pub organizations: DemoSeedDemoResponseOrganizations,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "passwordsRestored")]
    pub passwords_restored: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "usersAlreadyThere")]
    pub users_already_there: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "usersCreated")]
    pub users_created: f64,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct DemoSeedDemoResponseOrganizations {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "harbor")]
    pub harbor: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "maple")]
    pub maple: String,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct DiscoveryGetAuthMethodsResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "anonymous")]
    pub anonymous: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "email")]
    pub email: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "emailOtp")]
    pub email_otp: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "genericOAuth")]
    pub generic_o_auth: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "magicLink")]
    pub magic_link: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "passkey")]
    pub passkey: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "phoneNumber")]
    pub phone_number: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "socialProviders")]
    pub social_providers: Vec<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "sso")]
    pub sso: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "twoFactor")]
    pub two_factor: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "username")]
    pub username: bool,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
#[serde(deny_unknown_fields)]
pub struct UserSurfacePermissionsParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: UserSurfacePermissionsParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct UserSurfacePermissionsResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "slug")]
    pub slug: String,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
#[serde(deny_unknown_fields)]
pub struct UserSurfaceRolesParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: UserSurfaceRolesParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct UserSurfaceRolesResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
#[serde(deny_unknown_fields)]
pub struct UserSurfaceScopedPermissionsParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: UserSurfaceScopedPermissionsParamsField0,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "organizationId")]
    pub organization_id: UserSurfaceScopedPermissionsParamsField1,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "sessionId")]
    pub session_id: UserSurfaceScopedPermissionsParamsField2,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct UserSurfaceScopedPermissionsResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "slug")]
    pub slug: String,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
#[serde(deny_unknown_fields)]
pub struct UserSurfaceScopedRolesParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: UserSurfaceScopedRolesParamsField0,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "organizationId")]
    pub organization_id: UserSurfaceScopedRolesParamsField1,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "sessionId")]
    pub session_id: UserSurfaceScopedRolesParamsField2,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct UserSurfaceScopedRolesResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
pub type ComplianceEraseUserDataParamsField0 = String;
pub type ComplianceExportUserDataParamsField0 = String;
pub type UserSurfacePermissionsParamsField0 = String;
pub type UserSurfaceRolesParamsField0 = String;
pub type UserSurfaceScopedPermissionsParamsField0 = String;
pub type UserSurfaceScopedPermissionsParamsField1 = String;
pub type UserSurfaceScopedPermissionsParamsField2 = String;
pub type UserSurfaceScopedRolesParamsField0 = String;
pub type UserSurfaceScopedRolesParamsField1 = String;
pub type UserSurfaceScopedRolesParamsField2 = String;
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct DiscoveryGetAuthMethodsRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for DiscoveryGetAuthMethodsRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("DiscoveryGetAuthMethodsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum DiscoveryGetAuthMethodsResponses {
    Status200(Box<DiscoveryGetAuthMethodsResponse>),
    Status400(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct UserSurfaceRolesRequest {
    pub params: UserSurfaceRolesParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for UserSurfaceRolesRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("UserSurfaceRolesRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum UserSurfaceRolesResponses {
    Status200(Vec<UserSurfaceRolesResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct UserSurfacePermissionsRequest {
    pub params: UserSurfacePermissionsParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for UserSurfacePermissionsRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("UserSurfacePermissionsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum UserSurfacePermissionsResponses {
    Status200(Vec<UserSurfacePermissionsResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct UserSurfaceScopedRolesRequest {
    pub params: UserSurfaceScopedRolesParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for UserSurfaceScopedRolesRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("UserSurfaceScopedRolesRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum UserSurfaceScopedRolesResponses {
    Status200(Vec<UserSurfaceScopedRolesResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct UserSurfaceScopedPermissionsRequest {
    pub params: UserSurfaceScopedPermissionsParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for UserSurfaceScopedPermissionsRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("UserSurfaceScopedPermissionsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum UserSurfaceScopedPermissionsResponses {
    Status200(Vec<UserSurfaceScopedPermissionsResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct ComplianceEraseUserDataRequest {
    pub params: ComplianceEraseUserDataParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for ComplianceEraseUserDataRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("ComplianceEraseUserDataRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum ComplianceEraseUserDataResponses {
    Status200(Box<ComplianceEraseUserDataResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct ComplianceExportUserDataRequest {
    pub params: ComplianceExportUserDataParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for ComplianceExportUserDataRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("ComplianceExportUserDataRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum ComplianceExportUserDataResponses {
    Status200(Box<ComplianceExportUserDataResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct DemoSeedDemoRequest<T = DemoSeedDemoRequestBody> {
    pub params: BTreeMap<String, String>,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for DemoSeedDemoRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for DemoSeedDemoRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("DemoSeedDemoRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum DemoSeedDemoResponses {
    Status200(Box<DemoSeedDemoResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
}
