use std::fmt;
use forklaunch_universal_sdk as runtime;
use super::models::*;
use super::schemas;
type ClientRuntime = runtime::UniversalSdk;
#[derive(Clone)]
pub struct Client {
    runtime: ClientRuntime,
}
impl fmt::Debug for Client {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.debug_struct("Client").field("runtime", &self.runtime).finish()
    }
}
impl Client {
    #[must_use]
    pub fn new(base_url: impl Into<String>) -> Self {
        Self {
            runtime: ClientRuntime::new(base_url),
        }
    }
    /// Custom transports must enforce TLS verification and disable credential-bearing redirects.
    #[must_use]
    pub fn with_http_client(base_url: impl Into<String>, http: reqwest::Client) -> Self {
        Self {
            runtime: ClientRuntime::with_http_client(base_url, http),
        }
    }
    /// Local development only: permits plaintext credentials outside loopback.
    #[must_use]
    pub fn with_plaintext_development_transport(mut self) -> Self {
        self.runtime = self.runtime.with_plaintext_development_transport();
        self
    }
    #[must_use]
    pub fn with_default_header(
        mut self,
        name: impl Into<String>,
        value: impl Into<String>,
    ) -> Self {
        self.runtime = self.runtime.with_default_header(name, value);
        self
    }
    #[must_use]
    pub fn with_bearer_token(mut self, token: impl Into<String>) -> Self {
        self.runtime = self.runtime.with_bearer_token(token);
        self
    }
    #[must_use]
    pub fn with_jwt(self, token: impl Into<String>) -> Self {
        self.with_bearer_token(token)
    }
    #[must_use]
    pub fn with_basic_auth(
        mut self,
        username: impl Into<String>,
        password: impl Into<String>,
    ) -> Self {
        self.runtime = self.runtime.with_basic_auth(username, password);
        self
    }
    /// One fixed `authorization` value; an HMAC credential verifies at most once.
    /// Prefer `with_hmac_secret` for service-to-service calls.
    #[must_use]
    pub fn with_hmac_authorization(mut self, value: impl Into<String>) -> Self {
        self.runtime = self.runtime.with_hmac_authorization(value);
        self
    }
    /// Sign every request with the ForkLaunch request HMAC (`keyId=default`): the final
    /// method, URL path, body bytes, a fresh timestamp and a random nonce.
    #[must_use]
    pub fn with_hmac_secret(mut self, secret: impl Into<Vec<u8>>) -> Self {
        self.runtime = self.runtime.with_hmac_secret(secret);
        self
    }
    /// Sign every request with a named server key.
    #[must_use]
    pub fn with_hmac_signer(mut self, signer: HmacSigner) -> Self {
        self.runtime = self.runtime.with_hmac_signer(signer);
        self
    }
    #[must_use]
    pub fn with_auth_hook<F>(mut self, hook: F) -> Self
    where
        F: Fn(&mut SdkRequest) + Send + Sync + 'static,
    {
        self.runtime = self.runtime.with_auth_hook(hook);
        self
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn create_estimate_request(
        &self,
        input: CreateEstimateRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        Ok(
            self
                .create_estimate_raw_request(CreateEstimateRequest::<String> {
                    params: input.params,
                    query: input.query,
                    headers: input.headers,
                    body: input
                        .body
                        .map(|body| serde_json::to_string(&body))
                        .transpose()?,
                }),
        )
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn create_estimate(
        &self,
        input: CreateEstimateRequest,
    ) -> Result<CreateEstimateResponses, SdkError> {
        let input = CreateEstimateRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.create_estimate_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    #[must_use]
    pub fn create_estimate_raw_request(
        &self,
        input: CreateEstimateRequest<String>,
    ) -> SdkRequest {
        let path = runtime::path_with_params("/estimates", &input.params);
        SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        }
    }
    pub async fn create_estimate_raw(
        &self,
        input: CreateEstimateRequest<String>,
    ) -> Result<CreateEstimateResponses, SdkError> {
        let request = self.create_estimate_raw_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status200(body))
            }
            400 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status400(body))
            }
            401 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status401(body))
            }
            403 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status403(body))
            }
            404 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status404(body))
            }
            408 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status408(body))
            }
            409 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status409(body))
            }
            413 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status413(body))
            }
            415 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status415(body))
            }
            429 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status429(body))
            }
            500 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status500(body))
            }
            502 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status502(body))
            }
            503 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(CreateEstimateResponses::Status503(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn list_fee_schedule_request(
        &self,
        input: ListFeeScheduleRequest,
    ) -> SdkRequest {
        let path = runtime::path_with_params(
            "/fee-schedule",
            &::std::collections::BTreeMap::new(),
        );
        SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: ::std::collections::BTreeMap::new(),
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        }
    }
    /// Invoke this operation without request parameters or a body.
    pub async fn list_fee_schedule(&self) -> Result<ListFeeScheduleResponses, SdkError> {
        self.list_fee_schedule_with_options(ListFeeScheduleRequest::default()).await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn list_fee_schedule_with_options(
        &self,
        input: ListFeeScheduleRequest,
    ) -> Result<ListFeeScheduleResponses, SdkError> {
        let request = self.list_fee_schedule_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::LIST_FEE_SCHEDULE_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status200(body))
            }
            400 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status400(body))
            }
            401 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status401(body))
            }
            403 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status403(body))
            }
            404 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status404(body))
            }
            408 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status408(body))
            }
            409 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status409(body))
            }
            413 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status413(body))
            }
            415 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status415(body))
            }
            429 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status429(body))
            }
            500 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status500(body))
            }
            502 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status502(body))
            }
            503 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ListFeeScheduleResponses::Status503(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn get_health_request(&self, input: GetHealthRequest) -> SdkRequest {
        let path = runtime::path_with_params(
            "/health",
            &::std::collections::BTreeMap::new(),
        );
        SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: ::std::collections::BTreeMap::new(),
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        }
    }
    /// Invoke this operation without request parameters or a body.
    pub async fn get_health(&self) -> Result<GetHealthResponses, SdkError> {
        self.get_health_with_options(GetHealthRequest::default()).await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn get_health_with_options(
        &self,
        input: GetHealthRequest,
    ) -> Result<GetHealthResponses, SdkError> {
        let request = self.get_health_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::GET_HEALTH_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status200(body))
            }
            400 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status400(body))
            }
            401 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status401(body))
            }
            403 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status403(body))
            }
            404 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status404(body))
            }
            408 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status408(body))
            }
            409 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status409(body))
            }
            413 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status413(body))
            }
            415 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status415(body))
            }
            429 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status429(body))
            }
            500 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status500(body))
            }
            502 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status502(body))
            }
            503 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetHealthResponses::Status503(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn get_liveness_request(&self, input: GetLivenessRequest) -> SdkRequest {
        let path = runtime::path_with_params(
            "/health/live",
            &::std::collections::BTreeMap::new(),
        );
        SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: ::std::collections::BTreeMap::new(),
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        }
    }
    /// Invoke this operation without request parameters or a body.
    pub async fn get_liveness(&self) -> Result<GetLivenessResponses, SdkError> {
        self.get_liveness_with_options(GetLivenessRequest::default()).await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn get_liveness_with_options(
        &self,
        input: GetLivenessRequest,
    ) -> Result<GetLivenessResponses, SdkError> {
        let request = self.get_liveness_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::GET_LIVENESS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status200(body))
            }
            400 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status400(body))
            }
            401 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status401(body))
            }
            403 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status403(body))
            }
            404 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status404(body))
            }
            408 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status408(body))
            }
            409 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status409(body))
            }
            413 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status413(body))
            }
            415 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status415(body))
            }
            429 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status429(body))
            }
            500 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status500(body))
            }
            502 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status502(body))
            }
            503 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetLivenessResponses::Status503(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn get_readiness_request(&self, input: GetReadinessRequest) -> SdkRequest {
        let path = runtime::path_with_params(
            "/health/ready",
            &::std::collections::BTreeMap::new(),
        );
        SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: ::std::collections::BTreeMap::new(),
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        }
    }
    /// Invoke this operation without request parameters or a body.
    pub async fn get_readiness(&self) -> Result<GetReadinessResponses, SdkError> {
        self.get_readiness_with_options(GetReadinessRequest::default()).await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn get_readiness_with_options(
        &self,
        input: GetReadinessRequest,
    ) -> Result<GetReadinessResponses, SdkError> {
        let request = self.get_readiness_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::GET_HEALTH_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status200(body))
            }
            400 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status400(body))
            }
            401 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status401(body))
            }
            403 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status403(body))
            }
            404 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status404(body))
            }
            408 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status408(body))
            }
            409 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status409(body))
            }
            413 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status413(body))
            }
            415 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status415(body))
            }
            429 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status429(body))
            }
            500 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status500(body))
            }
            502 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status502(body))
            }
            503 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CREATE_ESTIMATE_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(GetReadinessResponses::Status503(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
}
