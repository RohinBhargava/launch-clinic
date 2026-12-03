use std::fmt;
use std::collections::BTreeMap;
use forklaunch_universal_sdk as runtime;
pub use runtime::{SdkError, SdkAuth, HmacSigner, SdkResponseWithHeaders};
pub type SdkRequest = runtime::SdkRequest;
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
pub struct EndpointFailure {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "error")]
    pub error: String,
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
pub struct Estimate {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "lines")]
    pub lines: Vec<EstimateLine>,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "totalCents")]
    pub total_cents: i64,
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
pub struct EstimateLine {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "cents")]
    pub cents: i64,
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
pub struct EstimateRequest {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "durationMinutes")]
    pub duration_minutes: i64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "insured")]
    pub insured: bool,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: String,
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
pub struct FeeSchedule {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "fees")]
    pub fees: Vec<FeeScheduleEntry>,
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
pub struct FeeScheduleEntry {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "baseCents")]
    pub base_cents: i64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "insuredDiscountPercent")]
    pub insured_discount_percent: i64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "perQuarterHourCents")]
    pub per_quarter_hour_cents: i64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "visitType")]
    pub visit_type: String,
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
pub struct HealthResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "feeCount")]
    pub fee_count: u64,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "routes")]
    pub routes: Vec<String>,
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
pub struct LivenessResponse {
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "service")]
    pub service: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "status")]
    pub status: String,
    #[serde(deserialize_with = "deserialize_required_field")]
    #[serde(rename = "version")]
    pub version: String,
    #[serde(flatten)]
    pub additional_properties: BTreeMap<String, ::serde_json::Value>,
}
pub type CreateEstimateRequestBody = EstimateRequest;
pub type CreateEstimateResponseLinesItem = EstimateLinesItem;
pub type EstimateLinesItem = EstimateLine;
pub type FeeScheduleFeesItem = FeeScheduleEntry;
pub type ListFeeScheduleResponseFeesItem = FeeScheduleFeesItem;
#[derive(Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct CreateEstimateRequest<T = CreateEstimateRequestBody> {
    pub params: BTreeMap<String, String>,
    pub query: BTreeMap<String, String>,
    pub headers: BTreeMap<String, String>,
    pub body: Option<T>,
}
impl<T> Default for CreateEstimateRequest<T> {
    fn default() -> Self {
        Self {
            params: Default::default(),
            query: Default::default(),
            headers: Default::default(),
            body: None,
        }
    }
}
impl<T> fmt::Debug for CreateEstimateRequest<T> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("CreateEstimateRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .field("has_body", &self.body.is_some())
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum CreateEstimateResponses {
    Status200(Box<Estimate>),
    Status400(Box<EndpointFailure>),
    Status401(Box<EndpointFailure>),
    Status403(Box<EndpointFailure>),
    Status404(Box<EndpointFailure>),
    Status408(Box<EndpointFailure>),
    Status409(Box<EndpointFailure>),
    Status413(Box<EndpointFailure>),
    Status415(Box<EndpointFailure>),
    Status429(Box<EndpointFailure>),
    Status500(Box<EndpointFailure>),
    Status502(Box<EndpointFailure>),
    Status503(Box<EndpointFailure>),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct ListFeeScheduleRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for ListFeeScheduleRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("ListFeeScheduleRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum ListFeeScheduleResponses {
    Status200(Box<FeeSchedule>),
    Status400(Box<EndpointFailure>),
    Status401(Box<EndpointFailure>),
    Status403(Box<EndpointFailure>),
    Status404(Box<EndpointFailure>),
    Status408(Box<EndpointFailure>),
    Status409(Box<EndpointFailure>),
    Status413(Box<EndpointFailure>),
    Status415(Box<EndpointFailure>),
    Status429(Box<EndpointFailure>),
    Status500(Box<EndpointFailure>),
    Status502(Box<EndpointFailure>),
    Status503(Box<EndpointFailure>),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct GetHealthRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for GetHealthRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("GetHealthRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum GetHealthResponses {
    Status200(Box<HealthResponse>),
    Status400(Box<EndpointFailure>),
    Status401(Box<EndpointFailure>),
    Status403(Box<EndpointFailure>),
    Status404(Box<EndpointFailure>),
    Status408(Box<EndpointFailure>),
    Status409(Box<EndpointFailure>),
    Status413(Box<EndpointFailure>),
    Status415(Box<EndpointFailure>),
    Status429(Box<EndpointFailure>),
    Status500(Box<EndpointFailure>),
    Status502(Box<EndpointFailure>),
    Status503(Box<EndpointFailure>),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct GetLivenessRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for GetLivenessRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("GetLivenessRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum GetLivenessResponses {
    Status200(Box<LivenessResponse>),
    Status400(Box<EndpointFailure>),
    Status401(Box<EndpointFailure>),
    Status403(Box<EndpointFailure>),
    Status404(Box<EndpointFailure>),
    Status408(Box<EndpointFailure>),
    Status409(Box<EndpointFailure>),
    Status413(Box<EndpointFailure>),
    Status415(Box<EndpointFailure>),
    Status429(Box<EndpointFailure>),
    Status500(Box<EndpointFailure>),
    Status502(Box<EndpointFailure>),
    Status503(Box<EndpointFailure>),
}
#[derive(Default, Clone, PartialEq, Eq, ::serde::Serialize, ::serde::Deserialize)]
pub struct GetReadinessRequest {
    pub headers: BTreeMap<String, String>,
}
impl fmt::Debug for GetReadinessRequest {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("GetReadinessRequest")
            .field("params", &"<redacted>")
            .field("query", &"<redacted>")
            .field("headers", &"<redacted>")
            .finish_non_exhaustive()
    }
}
#[derive(Debug, Clone, PartialEq, ::serde::Serialize, ::serde::Deserialize)]
pub enum GetReadinessResponses {
    Status200(Box<HealthResponse>),
    Status400(Box<EndpointFailure>),
    Status401(Box<EndpointFailure>),
    Status403(Box<EndpointFailure>),
    Status404(Box<EndpointFailure>),
    Status408(Box<EndpointFailure>),
    Status409(Box<EndpointFailure>),
    Status413(Box<EndpointFailure>),
    Status415(Box<EndpointFailure>),
    Status429(Box<EndpointFailure>),
    Status500(Box<EndpointFailure>),
    Status502(Box<EndpointFailure>),
    Status503(Box<EndpointFailure>),
}
