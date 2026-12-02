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
pub struct ClinicProfileGetClinicResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "configured")]
    pub configured: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "timezone")]
    pub timezone: String,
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
pub struct ClinicProfileSetClinicRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "timezone")]
    pub timezone: String,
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
pub struct ClinicProfileSetClinicResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "configured")]
    pub configured: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "timezone")]
    pub timezone: String,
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
pub struct InternalGetReminderContactParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: InternalGetReminderContactParamsField0,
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
pub struct InternalGetReminderContactQuery {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "organizationId")]
    pub organization_id: Option<InternalGetReminderContactQueryField0>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct InternalGetReminderContactResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "alreadySent")]
    pub already_sent: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "clinicName")]
    pub clinic_name: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "email")]
    pub email: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "emailConsent")]
    pub email_consent: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "firstName")]
    pub first_name: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "phone")]
    pub phone: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "smsConsent")]
    pub sms_consent: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: InternalGetReminderContactResponseStatus,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "timezone")]
    pub timezone: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitId")]
    pub visit_id: String,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum InternalGetReminderContactResponseStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl InternalGetReminderContactResponseStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for InternalGetReminderContactResponseStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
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
pub struct InternalListFailedSummaryJobsQuery {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "organizationId")]
    pub organization_id: Option<InternalListFailedSummaryJobsQueryField0>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct InternalListFailedSummaryJobsResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "attempts")]
    pub attempts: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "failedAt")]
    pub failed_at: String,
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
pub struct InternalMarkReminderSentParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: InternalMarkReminderSentParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct InternalMarkReminderSentRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "organizationId")]
    pub organization_id: String,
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
pub struct InternalMarkReminderSentResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "reminderSentAt")]
    pub reminder_sent_at: String,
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
pub struct InternalRequeueSummaryJobParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: InternalRequeueSummaryJobParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct InternalRequeueSummaryJobRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "organizationId")]
    pub organization_id: String,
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
pub struct InternalRequeueSummaryJobResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "requeued")]
    pub requeued: bool,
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
pub struct InternalResetDemoResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: InternalResetDemoResponseCodes,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "iam")]
    pub iam: InternalResetDemoResponseIam,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "mode")]
    pub mode: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "ok")]
    pub ok: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "shop")]
    pub shop: InternalResetDemoResponseShop,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visits")]
    pub visits: InternalResetDemoResponseVisits,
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
pub struct InternalResetDemoResponseCodes {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalResetDemoResponseIam {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalResetDemoResponseShop {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalResetDemoResponseVisits {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalResetDemoStatus502Response {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: InternalResetDemoStatus502ResponseCodes,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "iam")]
    pub iam: InternalResetDemoStatus502ResponseIam,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "mode")]
    pub mode: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "ok")]
    pub ok: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "shop")]
    pub shop: InternalResetDemoStatus502ResponseShop,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visits")]
    pub visits: InternalResetDemoStatus502ResponseVisits,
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
pub struct InternalResetDemoStatus502ResponseCodes {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalResetDemoStatus502ResponseIam {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalResetDemoStatus502ResponseShop {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalResetDemoStatus502ResponseVisits {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSeedDemoResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: InternalSeedDemoResponseCodes,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "iam")]
    pub iam: InternalSeedDemoResponseIam,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "mode")]
    pub mode: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "ok")]
    pub ok: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "shop")]
    pub shop: InternalSeedDemoResponseShop,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visits")]
    pub visits: InternalSeedDemoResponseVisits,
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
pub struct InternalSeedDemoResponseCodes {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSeedDemoResponseIam {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSeedDemoResponseShop {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSeedDemoResponseVisits {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSeedDemoStatus502Response {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: InternalSeedDemoStatus502ResponseCodes,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "iam")]
    pub iam: InternalSeedDemoStatus502ResponseIam,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "mode")]
    pub mode: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "ok")]
    pub ok: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "shop")]
    pub shop: InternalSeedDemoStatus502ResponseShop,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visits")]
    pub visits: InternalSeedDemoStatus502ResponseVisits,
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
pub struct InternalSeedDemoStatus502ResponseCodes {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSeedDemoStatus502ResponseIam {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSeedDemoStatus502ResponseShop {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSeedDemoStatus502ResponseVisits {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "detail")]
    pub detail: String,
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
pub struct InternalSweepRemindersResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "due")]
    pub due: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "queued")]
    pub queued: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "skipped")]
    pub skipped: bool,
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
pub struct PatientsCreatePatientHeaders {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "idempotency-key")]
    pub idempotency_key: Option<PatientsCreatePatientHeadersField0>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct PatientsCreatePatientRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "dateOfBirth")]
    pub date_of_birth: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "email")]
    pub email: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "emailReminders")]
    pub email_reminders: Option<bool>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "notes")]
    pub notes: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "phone")]
    pub phone: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "smsReminders")]
    pub sms_reminders: Option<bool>,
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
pub struct PatientsCreatePatientResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "dateOfBirth")]
    pub date_of_birth: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "email")]
    pub email: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "emailReminders")]
    pub email_reminders: Option<bool>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "notes")]
    pub notes: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "phone")]
    pub phone: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "remindersConsentAt")]
    pub reminders_consent_at: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "remindersConsentSource")]
    pub reminders_consent_source: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "smsReminders")]
    pub sms_reminders: Option<bool>,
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
pub struct PatientsGetPatientParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: PatientsGetPatientParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct PatientsGetPatientResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "dateOfBirth")]
    pub date_of_birth: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "email")]
    pub email: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "emailReminders")]
    pub email_reminders: Option<bool>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "notes")]
    pub notes: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "phone")]
    pub phone: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "remindersConsentAt")]
    pub reminders_consent_at: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "remindersConsentSource")]
    pub reminders_consent_source: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "smsReminders")]
    pub sms_reminders: Option<bool>,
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
pub struct PatientsListPatientsQuery {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "after")]
    pub after: Option<PatientsListPatientsQueryField0>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "limit")]
    pub limit: Option<PatientsListPatientsQueryField1>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "offset")]
    pub offset: Option<PatientsListPatientsQueryField2>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct PatientsListPatientsResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "birthYear")]
    pub birth_year: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "phoneMasked")]
    pub phone_masked: String,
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
pub struct PatientsReadPatientRecordRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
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
pub struct PatientsReadPatientRecordResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "dateOfBirth")]
    pub date_of_birth: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "email")]
    pub email: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "emailReminders")]
    pub email_reminders: Option<bool>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "name")]
    pub name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "notes")]
    pub notes: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "phone")]
    pub phone: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "remindersConsentAt")]
    pub reminders_consent_at: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "remindersConsentSource")]
    pub reminders_consent_source: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "smsReminders")]
    pub sms_reminders: Option<bool>,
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
pub struct PatientsSetReminderPreferencesParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: PatientsSetReminderPreferencesParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct PatientsSetReminderPreferencesRequestBody {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "emailReminders")]
    pub email_reminders: Option<bool>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "smsReminders")]
    pub sms_reminders: Option<bool>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "source")]
    pub source: String,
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
pub struct PatientsSetReminderPreferencesResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "emailReminders")]
    pub email_reminders: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "remindersConsentAt")]
    pub reminders_consent_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "remindersConsentSource")]
    pub reminders_consent_source: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "smsReminders")]
    pub sms_reminders: bool,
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
#[serde(deny_unknown_fields)]
pub struct VisitsCancelVisitParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: VisitsCancelVisitParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsCancelVisitResponse {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "clinicianNote")]
    pub clinician_note: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: Vec<VisitsCancelVisitResponseCodesItem>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: f64,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "estimateCents")]
    pub estimate_cents: Option<f64>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientName")]
    pub patient_name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reminderSentAt")]
    pub reminder_sent_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsCancelVisitResponseStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summary")]
    pub summary: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summaryStatus")]
    pub summary_status: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: VisitsCancelVisitResponseVisitType,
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
pub struct VisitsCancelVisitResponseCodesItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "code")]
    pub code: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codeSet")]
    pub code_set: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "description")]
    pub description: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "kind")]
    pub kind: VisitsCancelVisitResponseCodesItemKind,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsCancelVisitResponseCodesItemStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "units")]
    pub units: Option<f64>,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCancelVisitResponseCodesItemKind {
    #[default]
    #[serde(rename = "diagnosis")]
    Diagnosis,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsCancelVisitResponseCodesItemKind {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Diagnosis => "diagnosis",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsCancelVisitResponseCodesItemKind {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCancelVisitResponseCodesItemStatus {
    #[default]
    #[serde(rename = "valid")]
    Valid,
    #[serde(rename = "invalid")]
    Invalid,
}
impl VisitsCancelVisitResponseCodesItemStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Valid => "valid",
            Self::Invalid => "invalid",
        }
    }
}
impl ::std::fmt::Display for VisitsCancelVisitResponseCodesItemStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCancelVisitResponseStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsCancelVisitResponseStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsCancelVisitResponseStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCancelVisitResponseVisitType {
    #[default]
    #[serde(rename = "new-patient")]
    NewPatient,
    #[serde(rename = "follow-up")]
    FollowUp,
    #[serde(rename = "telehealth")]
    Telehealth,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsCancelVisitResponseVisitType {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NewPatient => "new-patient",
            Self::FollowUp => "follow-up",
            Self::Telehealth => "telehealth",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsCancelVisitResponseVisitType {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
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
pub struct VisitsCheckClaimParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: VisitsCheckClaimParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsCheckClaimResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "checkedAt")]
    pub checked_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "claimStatus")]
    pub claim_status: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "clean")]
    pub clean: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codeSet")]
    pub code_set: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "findings")]
    pub findings: Vec<VisitsCheckClaimResponseFindingsItem>,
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
pub struct VisitsCheckClaimResponseFindingsItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "carcCode")]
    pub carc_code: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "category")]
    pub category: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "chargeLine")]
    pub charge_line: Option<f64>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "code")]
    pub code: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "message")]
    pub message: String,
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
pub struct VisitsCompleteVisitParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: VisitsCompleteVisitParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsCompleteVisitRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "clinicianNote")]
    pub clinician_note: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "diagnosisCodes")]
    pub diagnosis_codes: Option<Vec<String>>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "procedures")]
    pub procedures: Option<Vec<VisitsCompleteVisitRequestBodyProceduresItem>>,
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
pub struct VisitsCompleteVisitRequestBodyProceduresItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "code")]
    pub code: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "units")]
    pub units: Option<f64>,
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
pub struct VisitsCompleteVisitResponse {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "clinicianNote")]
    pub clinician_note: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: Vec<VisitsCompleteVisitResponseCodesItem>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: f64,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "estimateCents")]
    pub estimate_cents: Option<f64>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientName")]
    pub patient_name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reminderSentAt")]
    pub reminder_sent_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsCompleteVisitResponseStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summary")]
    pub summary: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summaryStatus")]
    pub summary_status: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: VisitsCompleteVisitResponseVisitType,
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
pub struct VisitsCompleteVisitResponseCodesItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "code")]
    pub code: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codeSet")]
    pub code_set: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "description")]
    pub description: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "kind")]
    pub kind: VisitsCompleteVisitResponseCodesItemKind,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsCompleteVisitResponseCodesItemStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "units")]
    pub units: Option<f64>,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCompleteVisitResponseCodesItemKind {
    #[default]
    #[serde(rename = "diagnosis")]
    Diagnosis,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsCompleteVisitResponseCodesItemKind {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Diagnosis => "diagnosis",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsCompleteVisitResponseCodesItemKind {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCompleteVisitResponseCodesItemStatus {
    #[default]
    #[serde(rename = "valid")]
    Valid,
    #[serde(rename = "invalid")]
    Invalid,
}
impl VisitsCompleteVisitResponseCodesItemStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Valid => "valid",
            Self::Invalid => "invalid",
        }
    }
}
impl ::std::fmt::Display for VisitsCompleteVisitResponseCodesItemStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCompleteVisitResponseStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsCompleteVisitResponseStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsCompleteVisitResponseStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCompleteVisitResponseVisitType {
    #[default]
    #[serde(rename = "new-patient")]
    NewPatient,
    #[serde(rename = "follow-up")]
    FollowUp,
    #[serde(rename = "telehealth")]
    Telehealth,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsCompleteVisitResponseVisitType {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NewPatient => "new-patient",
            Self::FollowUp => "follow-up",
            Self::Telehealth => "telehealth",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsCompleteVisitResponseVisitType {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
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
pub struct VisitsCreateVisitHeaders {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "idempotency-key")]
    pub idempotency_key: Option<VisitsCreateVisitHeadersField0>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsCreateVisitRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "reason")]
    pub reason: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: VisitsCreateVisitRequestBodyVisitType,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCreateVisitRequestBodyVisitType {
    #[default]
    #[serde(rename = "new-patient")]
    NewPatient,
    #[serde(rename = "follow-up")]
    FollowUp,
    #[serde(rename = "telehealth")]
    Telehealth,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsCreateVisitRequestBodyVisitType {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NewPatient => "new-patient",
            Self::FollowUp => "follow-up",
            Self::Telehealth => "telehealth",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsCreateVisitRequestBodyVisitType {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsCreateVisitResponse {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "clinicianNote")]
    pub clinician_note: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: Vec<VisitsCreateVisitResponseCodesItem>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: f64,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "estimateCents")]
    pub estimate_cents: Option<f64>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientName")]
    pub patient_name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reminderSentAt")]
    pub reminder_sent_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsCreateVisitResponseStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summary")]
    pub summary: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summaryStatus")]
    pub summary_status: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: VisitsCreateVisitResponseVisitType,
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
pub struct VisitsCreateVisitResponseCodesItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "code")]
    pub code: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codeSet")]
    pub code_set: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "description")]
    pub description: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "kind")]
    pub kind: VisitsCreateVisitResponseCodesItemKind,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsCreateVisitResponseCodesItemStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "units")]
    pub units: Option<f64>,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCreateVisitResponseCodesItemKind {
    #[default]
    #[serde(rename = "diagnosis")]
    Diagnosis,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsCreateVisitResponseCodesItemKind {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Diagnosis => "diagnosis",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsCreateVisitResponseCodesItemKind {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCreateVisitResponseCodesItemStatus {
    #[default]
    #[serde(rename = "valid")]
    Valid,
    #[serde(rename = "invalid")]
    Invalid,
}
impl VisitsCreateVisitResponseCodesItemStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Valid => "valid",
            Self::Invalid => "invalid",
        }
    }
}
impl ::std::fmt::Display for VisitsCreateVisitResponseCodesItemStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCreateVisitResponseStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsCreateVisitResponseStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsCreateVisitResponseStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsCreateVisitResponseVisitType {
    #[default]
    #[serde(rename = "new-patient")]
    NewPatient,
    #[serde(rename = "follow-up")]
    FollowUp,
    #[serde(rename = "telehealth")]
    Telehealth,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsCreateVisitResponseVisitType {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NewPatient => "new-patient",
            Self::FollowUp => "follow-up",
            Self::Telehealth => "telehealth",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsCreateVisitResponseVisitType {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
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
pub struct VisitsEstimateVisitParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: VisitsEstimateVisitParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsEstimateVisitRequestBody {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "insured")]
    pub insured: bool,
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
pub struct VisitsEstimateVisitResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "estimateCents")]
    pub estimate_cents: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "lines")]
    pub lines: Vec<VisitsEstimateVisitResponseLinesItem>,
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
pub struct VisitsEstimateVisitResponseLinesItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "cents")]
    pub cents: f64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "label")]
    pub label: String,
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
pub struct VisitsGetVisitParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: VisitsGetVisitParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsGetVisitResponse {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "clinicianNote")]
    pub clinician_note: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: Vec<VisitsGetVisitResponseCodesItem>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: f64,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "estimateCents")]
    pub estimate_cents: Option<f64>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientName")]
    pub patient_name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reminderSentAt")]
    pub reminder_sent_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsGetVisitResponseStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summary")]
    pub summary: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summaryStatus")]
    pub summary_status: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: VisitsGetVisitResponseVisitType,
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
pub struct VisitsGetVisitResponseCodesItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "code")]
    pub code: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codeSet")]
    pub code_set: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "description")]
    pub description: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "kind")]
    pub kind: VisitsGetVisitResponseCodesItemKind,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsGetVisitResponseCodesItemStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "units")]
    pub units: Option<f64>,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsGetVisitResponseCodesItemKind {
    #[default]
    #[serde(rename = "diagnosis")]
    Diagnosis,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsGetVisitResponseCodesItemKind {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Diagnosis => "diagnosis",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsGetVisitResponseCodesItemKind {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsGetVisitResponseCodesItemStatus {
    #[default]
    #[serde(rename = "valid")]
    Valid,
    #[serde(rename = "invalid")]
    Invalid,
}
impl VisitsGetVisitResponseCodesItemStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Valid => "valid",
            Self::Invalid => "invalid",
        }
    }
}
impl ::std::fmt::Display for VisitsGetVisitResponseCodesItemStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsGetVisitResponseStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsGetVisitResponseStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsGetVisitResponseStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsGetVisitResponseVisitType {
    #[default]
    #[serde(rename = "new-patient")]
    NewPatient,
    #[serde(rename = "follow-up")]
    FollowUp,
    #[serde(rename = "telehealth")]
    Telehealth,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsGetVisitResponseVisitType {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NewPatient => "new-patient",
            Self::FollowUp => "follow-up",
            Self::Telehealth => "telehealth",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsGetVisitResponseVisitType {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsListPatientVisitsRequestBody {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "after")]
    pub after: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "from")]
    pub from: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "limit")]
    pub limit: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "offset")]
    pub offset: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "status")]
    pub status: Option<VisitsListPatientVisitsRequestBodyStatus>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "to")]
    pub to: Option<String>,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsListPatientVisitsRequestBodyStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsListPatientVisitsRequestBodyStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsListPatientVisitsRequestBodyStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsListPatientVisitsResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: f64,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "estimateCents")]
    pub estimate_cents: Option<f64>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientName")]
    pub patient_name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reminderSentAt")]
    pub reminder_sent_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsListPatientVisitsResponseItemStatus,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: VisitsListPatientVisitsResponseItemVisitType,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsListPatientVisitsResponseItemStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsListPatientVisitsResponseItemStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsListPatientVisitsResponseItemStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsListPatientVisitsResponseItemVisitType {
    #[default]
    #[serde(rename = "new-patient")]
    NewPatient,
    #[serde(rename = "follow-up")]
    FollowUp,
    #[serde(rename = "telehealth")]
    Telehealth,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsListPatientVisitsResponseItemVisitType {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NewPatient => "new-patient",
            Self::FollowUp => "follow-up",
            Self::Telehealth => "telehealth",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsListPatientVisitsResponseItemVisitType {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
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
pub struct VisitsListVisitsQuery {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "after")]
    pub after: Option<VisitsListVisitsQueryField0>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "from")]
    pub from: Option<VisitsListVisitsQueryField1>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "limit")]
    pub limit: Option<VisitsListVisitsQueryField2>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "offset")]
    pub offset: Option<VisitsListVisitsQueryField3>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "status")]
    pub status: Option<VisitsListVisitsQueryField4>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "to")]
    pub to: Option<VisitsListVisitsQueryField5>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsListVisitsQueryField4 {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsListVisitsQueryField4 {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsListVisitsQueryField4 {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsListVisitsResponseItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: f64,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "estimateCents")]
    pub estimate_cents: Option<f64>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientName")]
    pub patient_name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reminderSentAt")]
    pub reminder_sent_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsListVisitsResponseItemStatus,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: VisitsListVisitsResponseItemVisitType,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsListVisitsResponseItemStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsListVisitsResponseItemStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsListVisitsResponseItemStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsListVisitsResponseItemVisitType {
    #[default]
    #[serde(rename = "new-patient")]
    NewPatient,
    #[serde(rename = "follow-up")]
    FollowUp,
    #[serde(rename = "telehealth")]
    Telehealth,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsListVisitsResponseItemVisitType {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NewPatient => "new-patient",
            Self::FollowUp => "follow-up",
            Self::Telehealth => "telehealth",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsListVisitsResponseItemVisitType {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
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
pub struct VisitsSendVisitReminderParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: VisitsSendVisitReminderParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsSendVisitReminderResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "channels")]
    pub channels: VisitsSendVisitReminderResponseChannels,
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
pub struct VisitsSendVisitReminderResponseChannels {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "email")]
    pub email: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "sms")]
    pub sms: bool,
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
pub struct VisitsSummarizeVisitParams {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: VisitsSummarizeVisitParamsField0,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub struct VisitsSummarizeVisitResponse {
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "clinicianNote")]
    pub clinician_note: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codes")]
    pub codes: Vec<VisitsSummarizeVisitResponseCodesItem>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: f64,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "estimateCents")]
    pub estimate_cents: Option<f64>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "id")]
    pub id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientId")]
    pub patient_id: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "patientName")]
    pub patient_name: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reminderSentAt")]
    pub reminder_sent_at: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsSummarizeVisitResponseStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summary")]
    pub summary: Option<String>,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "summaryStatus")]
    pub summary_status: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: VisitsSummarizeVisitResponseVisitType,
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
pub struct VisitsSummarizeVisitResponseCodesItem {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "code")]
    pub code: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "codeSet")]
    pub code_set: String,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "description")]
    pub description: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "kind")]
    pub kind: VisitsSummarizeVisitResponseCodesItemKind,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "reason")]
    pub reason: Option<String>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: VisitsSummarizeVisitResponseCodesItemStatus,
    #[serde(
        default,
        deserialize_with = "deserialize_optional_field",
        skip_serializing_if = "::std::option::Option::is_none"
    )]
    #[serde(rename = "units")]
    pub units: Option<f64>,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsSummarizeVisitResponseCodesItemKind {
    #[default]
    #[serde(rename = "diagnosis")]
    Diagnosis,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsSummarizeVisitResponseCodesItemKind {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Diagnosis => "diagnosis",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsSummarizeVisitResponseCodesItemKind {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsSummarizeVisitResponseCodesItemStatus {
    #[default]
    #[serde(rename = "valid")]
    Valid,
    #[serde(rename = "invalid")]
    Invalid,
}
impl VisitsSummarizeVisitResponseCodesItemStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Valid => "valid",
            Self::Invalid => "invalid",
        }
    }
}
impl ::std::fmt::Display for VisitsSummarizeVisitResponseCodesItemStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsSummarizeVisitResponseStatus {
    #[default]
    #[serde(rename = "scheduled")]
    Scheduled,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "cancelled")]
    Cancelled,
}
impl VisitsSummarizeVisitResponseStatus {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Scheduled => "scheduled",
            Self::Completed => "completed",
            Self::Cancelled => "cancelled",
        }
    }
}
impl ::std::fmt::Display for VisitsSummarizeVisitResponseStatus {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
#[derive(
    ::std::fmt::Debug,
    ::std::clone::Clone,
    ::std::marker::Copy,
    ::std::default::Default,
    ::std::cmp::PartialEq,
    ::std::cmp::Eq,
    ::std::hash::Hash,
    ::std::cmp::PartialOrd,
    ::std::cmp::Ord,
    ::serde::Serialize,
    ::serde::Deserialize
)]
pub enum VisitsSummarizeVisitResponseVisitType {
    #[default]
    #[serde(rename = "new-patient")]
    NewPatient,
    #[serde(rename = "follow-up")]
    FollowUp,
    #[serde(rename = "telehealth")]
    Telehealth,
    #[serde(rename = "procedure")]
    Procedure,
}
impl VisitsSummarizeVisitResponseVisitType {
    /// The exact wire value.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NewPatient => "new-patient",
            Self::FollowUp => "follow-up",
            Self::Telehealth => "telehealth",
            Self::Procedure => "procedure",
        }
    }
}
impl ::std::fmt::Display for VisitsSummarizeVisitResponseVisitType {
    fn fmt(&self, formatter: &mut ::std::fmt::Formatter<'_>) -> ::std::fmt::Result {
        formatter.write_str(self.as_str())
    }
}
pub type ComplianceEraseUserDataParamsField0 = String;
pub type ComplianceExportUserDataParamsField0 = String;
pub type InternalGetReminderContactParamsField0 = String;
pub type InternalGetReminderContactQueryField0 = String;
pub type InternalListFailedSummaryJobsQueryField0 = String;
pub type InternalMarkReminderSentParamsField0 = String;
pub type InternalRequeueSummaryJobParamsField0 = String;
pub type PatientsCreatePatientHeadersField0 = String;
pub type PatientsGetPatientParamsField0 = String;
pub type PatientsListPatientsQueryField0 = String;
pub type PatientsListPatientsQueryField1 = String;
pub type PatientsListPatientsQueryField2 = String;
pub type PatientsSetReminderPreferencesParamsField0 = String;
pub type PlatformEventsReceivePlatformEventParamsField0 = String;
pub type PlatformEventsReceivePlatformEventRequestBody = ::serde_json::Value;
pub type VisitsCancelVisitParamsField0 = String;
pub type VisitsCheckClaimParamsField0 = String;
pub type VisitsCompleteVisitParamsField0 = String;
pub type VisitsCreateVisitHeadersField0 = String;
pub type VisitsEstimateVisitParamsField0 = String;
pub type VisitsGetVisitParamsField0 = String;
pub type VisitsListVisitsQueryField0 = String;
pub type VisitsListVisitsQueryField1 = String;
pub type VisitsListVisitsQueryField2 = String;
pub type VisitsListVisitsQueryField3 = String;
pub type VisitsListVisitsQueryField5 = String;
pub type VisitsSendVisitReminderParamsField0 = String;
pub type VisitsSummarizeVisitParamsField0 = String;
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
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsListVisitsRequest {
    pub params: BTreeMap<String, String>,
    pub query: VisitsListVisitsQuery,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for VisitsListVisitsRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsListVisitsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsListVisitsResponses {
    Status200(Vec<VisitsListVisitsResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsCreateVisitRequest<T = VisitsCreateVisitRequestBody> {
    pub params: BTreeMap<String, String>,
    pub query: BTreeMap<String, String>,
    pub headers: VisitsCreateVisitHeaders,
    pub body: Option<T>,
}
impl<T> Default for VisitsCreateVisitRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for VisitsCreateVisitRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsCreateVisitRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsCreateVisitResponses {
    Status201(Box<VisitsCreateVisitResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsListPatientVisitsRequest<T = VisitsListPatientVisitsRequestBody> {
    pub params: BTreeMap<String, String>,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for VisitsListPatientVisitsRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for VisitsListPatientVisitsRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsListPatientVisitsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsListPatientVisitsResponses {
    Status200(Vec<VisitsListPatientVisitsResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsGetVisitRequest {
    pub params: VisitsGetVisitParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for VisitsGetVisitRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsGetVisitRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsGetVisitResponses {
    Status200(Box<VisitsGetVisitResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsCancelVisitRequest {
    pub params: VisitsCancelVisitParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for VisitsCancelVisitRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsCancelVisitRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsCancelVisitResponses {
    Status200(Box<VisitsCancelVisitResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsSendVisitReminderRequest {
    pub params: VisitsSendVisitReminderParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for VisitsSendVisitReminderRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsSendVisitReminderRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsSendVisitReminderResponses {
    Status200(Box<VisitsSendVisitReminderResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsCompleteVisitRequest<T = VisitsCompleteVisitRequestBody> {
    pub params: VisitsCompleteVisitParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for VisitsCompleteVisitRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for VisitsCompleteVisitRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsCompleteVisitRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsCompleteVisitResponses {
    Status200(Box<VisitsCompleteVisitResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsCheckClaimRequest {
    pub params: VisitsCheckClaimParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for VisitsCheckClaimRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsCheckClaimRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsCheckClaimResponses {
    Status200(Box<VisitsCheckClaimResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsEstimateVisitRequest<T = VisitsEstimateVisitRequestBody> {
    pub params: VisitsEstimateVisitParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for VisitsEstimateVisitRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for VisitsEstimateVisitRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsEstimateVisitRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsEstimateVisitResponses {
    Status200(Box<VisitsEstimateVisitResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct VisitsSummarizeVisitRequest {
    pub params: VisitsSummarizeVisitParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for VisitsSummarizeVisitRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("VisitsSummarizeVisitRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum VisitsSummarizeVisitResponses {
    Status202(Box<VisitsSummarizeVisitResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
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
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct PatientsListPatientsRequest {
    pub params: BTreeMap<String, String>,
    pub query: PatientsListPatientsQuery,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for PatientsListPatientsRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("PatientsListPatientsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum PatientsListPatientsResponses {
    Status200(Vec<PatientsListPatientsResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct PatientsCreatePatientRequest<T = PatientsCreatePatientRequestBody> {
    pub params: BTreeMap<String, String>,
    pub query: BTreeMap<String, String>,
    pub headers: PatientsCreatePatientHeaders,
    pub body: Option<T>,
}
impl<T> Default for PatientsCreatePatientRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for PatientsCreatePatientRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("PatientsCreatePatientRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum PatientsCreatePatientResponses {
    Status201(Box<PatientsCreatePatientResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct PatientsGetPatientRequest {
    pub params: PatientsGetPatientParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for PatientsGetPatientRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("PatientsGetPatientRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum PatientsGetPatientResponses {
    Status200(Box<PatientsGetPatientResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct PatientsReadPatientRecordRequest<T = PatientsReadPatientRecordRequestBody> {
    pub params: BTreeMap<String, String>,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for PatientsReadPatientRecordRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for PatientsReadPatientRecordRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("PatientsReadPatientRecordRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum PatientsReadPatientRecordResponses {
    Status200(Box<PatientsReadPatientRecordResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct PatientsSetReminderPreferencesRequest<
    T = PatientsSetReminderPreferencesRequestBody,
> {
    pub params: PatientsSetReminderPreferencesParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for PatientsSetReminderPreferencesRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for PatientsSetReminderPreferencesRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("PatientsSetReminderPreferencesRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum PatientsSetReminderPreferencesResponses {
    Status200(Box<PatientsSetReminderPreferencesResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct InternalSweepRemindersRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for InternalSweepRemindersRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("InternalSweepRemindersRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum InternalSweepRemindersResponses {
    Status200(Box<InternalSweepRemindersResponse>),
    Status400(String),
    Status401(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct InternalSeedDemoRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for InternalSeedDemoRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("InternalSeedDemoRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum InternalSeedDemoResponses {
    Status200(Box<InternalSeedDemoResponse>),
    Status400(String),
    Status401(String),
    Status404(String),
    Status500(String),
    Status502(Box<InternalSeedDemoStatus502Response>),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct InternalResetDemoRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for InternalResetDemoRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("InternalResetDemoRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum InternalResetDemoResponses {
    Status200(Box<InternalResetDemoResponse>),
    Status400(String),
    Status401(String),
    Status404(String),
    Status500(String),
    Status502(Box<InternalResetDemoStatus502Response>),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct InternalGetReminderContactRequest {
    pub params: InternalGetReminderContactParams,
    pub query: InternalGetReminderContactQuery,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for InternalGetReminderContactRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("InternalGetReminderContactRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum InternalGetReminderContactResponses {
    Status200(Box<InternalGetReminderContactResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct InternalMarkReminderSentRequest<T = InternalMarkReminderSentRequestBody> {
    pub params: InternalMarkReminderSentParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for InternalMarkReminderSentRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for InternalMarkReminderSentRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("InternalMarkReminderSentRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum InternalMarkReminderSentResponses {
    Status200(Box<InternalMarkReminderSentResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct InternalListFailedSummaryJobsRequest {
    pub params: BTreeMap<String, String>,
    pub query: InternalListFailedSummaryJobsQuery,
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for InternalListFailedSummaryJobsRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("InternalListFailedSummaryJobsRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum InternalListFailedSummaryJobsResponses {
    Status200(Vec<InternalListFailedSummaryJobsResponseItem>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub struct InternalRequeueSummaryJobRequest<T = InternalRequeueSummaryJobRequestBody> {
    pub params: InternalRequeueSummaryJobParams,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for InternalRequeueSummaryJobRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for InternalRequeueSummaryJobRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("InternalRequeueSummaryJobRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum InternalRequeueSummaryJobResponses {
    Status200(Box<InternalRequeueSummaryJobResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status500(String),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct ClinicProfileGetClinicRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for ClinicProfileGetClinicRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("ClinicProfileGetClinicRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum ClinicProfileGetClinicResponses {
    Status200(Box<ClinicProfileGetClinicResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
#[derive(Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct ClinicProfileSetClinicRequest<T = ClinicProfileSetClinicRequestBody> {
    pub params: BTreeMap<String, String>,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for ClinicProfileSetClinicRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for ClinicProfileSetClinicRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("ClinicProfileSetClinicRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum ClinicProfileSetClinicResponses {
    Status200(Box<ClinicProfileSetClinicResponse>),
    Status400(String),
    Status401(String),
    Status403(String),
    Status404(String),
    Status409(String),
    Status500(String),
    Status502(String),
}
