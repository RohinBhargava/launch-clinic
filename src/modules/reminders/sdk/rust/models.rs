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
pub struct ComplianceEraseUserDataStatus500Response {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "incompleteEntities")]
    pub incomplete_entities: Vec<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "message")]
    pub message: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "referenceId")]
    pub reference_id: String,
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
pub struct ComplianceExportUserDataStatus500Response {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "incompleteEntities")]
    pub incomplete_entities: Vec<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "message")]
    pub message: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "referenceId")]
    pub reference_id: String,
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
pub struct HealthReadinessResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "checks")]
    pub checks: BTreeMap<String, String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "service")]
    pub service: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: String,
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
pub struct HealthReadinessStatus503Response {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "checks")]
    pub checks: BTreeMap<String, String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "service")]
    pub service: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: String,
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
pub struct PlatformEventsReceivePlatformEventParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "feature")]
    pub feature: PlatformEventsReceivePlatformEventParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct RemindersEnqueueReminderRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "organizationId")]
    pub organization_id: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "resend")]
    pub resend: Option<bool>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitId")]
    pub visit_id: String,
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
pub struct RemindersEnqueueReminderResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "queued")]
    pub queued: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitId")]
    pub visit_id: String,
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
pub struct RemindersListDeadLetteredJobsResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "deadLetteredAt")]
    pub dead_lettered_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "lastError")]
    pub last_error: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "nextAttemptAt")]
    pub next_attempt_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "organizationId")]
    pub organization_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "processed")]
    pub processed: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "retryCount")]
    pub retry_count: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitId")]
    pub visit_id: String,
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
pub struct RemindersListReminderJobsResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "deadLetteredAt")]
    pub dead_lettered_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "lastError")]
    pub last_error: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "nextAttemptAt")]
    pub next_attempt_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "organizationId")]
    pub organization_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "processed")]
    pub processed: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "retryCount")]
    pub retry_count: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitId")]
    pub visit_id: String,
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
pub struct RemindersRequeueReminderJobParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: RemindersRequeueReminderJobParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct RemindersRequeueReminderJobResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "requeued")]
    pub requeued: bool,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
pub type ComplianceEraseUserDataParamsField0 = String;
pub type ComplianceExportUserDataParamsField0 = String;
pub type PlatformEventsReceivePlatformEventParamsField0 = String;
pub type PlatformEventsReceivePlatformEventRequestBody = ::serde_json::Value;
pub type RemindersRequeueReminderJobParamsField0 = String;
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct HealthReadinessRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for HealthReadinessRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("HealthReadinessRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum HealthReadinessResponses {
    Status200(Box<HealthReadinessResponse>),
    Status400(String),
    Status404(String),
    Status500(String),
    Status503(Box<HealthReadinessStatus503Response>),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct RemindersListReminderJobsRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for RemindersListReminderJobsRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("RemindersListReminderJobsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum RemindersListReminderJobsResponses {
    Status200(Vec<RemindersListReminderJobsResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct RemindersEnqueueReminderRequest<T = RemindersEnqueueReminderRequestBody> {
    pub params: BTreeMap<String, String>,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for RemindersEnqueueReminderRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for RemindersEnqueueReminderRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("RemindersEnqueueReminderRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum RemindersEnqueueReminderResponses {
    Status200(Box<RemindersEnqueueReminderResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct RemindersListDeadLetteredJobsRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for RemindersListDeadLetteredJobsRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("RemindersListDeadLetteredJobsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum RemindersListDeadLetteredJobsResponses {
    Status200(Vec<RemindersListDeadLetteredJobsResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct RemindersRequeueReminderJobRequest {
    pub params: RemindersRequeueReminderJobParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for RemindersRequeueReminderJobRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("RemindersRequeueReminderJobRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum RemindersRequeueReminderJobResponses {
    Status200(Box<RemindersRequeueReminderJobResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct PlatformEventsReceivePlatformEventRequest<
    T = PlatformEventsReceivePlatformEventRequestBody,
> {
    pub params: PlatformEventsReceivePlatformEventParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for PlatformEventsReceivePlatformEventRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for PlatformEventsReceivePlatformEventRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("PlatformEventsReceivePlatformEventRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum PlatformEventsReceivePlatformEventResponses {
    Status200(String),
    Status400(String),
    Status401(String),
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
    Status500(Box<ComplianceEraseUserDataStatus500Response>),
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
    Status500(Box<ComplianceExportUserDataStatus500Response>),
}
