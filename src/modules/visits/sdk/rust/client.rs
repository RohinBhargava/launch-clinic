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
    /// Construct a transport request.
    #[must_use]
    pub fn health_readiness_request(&self, input: HealthReadinessRequest) -> SdkRequest {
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
    pub async fn health_readiness(&self) -> Result<HealthReadinessResponses, SdkError> {
        self.health_readiness_with_options(HealthReadinessRequest::default()).await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn health_readiness_with_options(
        &self,
        input: HealthReadinessRequest,
    ) -> Result<HealthReadinessResponses, SdkError> {
        let request = self.health_readiness_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(HealthReadinessResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(HealthReadinessResponses::Status400(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(HealthReadinessResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(HealthReadinessResponses::Status500(body))
            }
            503 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(HealthReadinessResponses::Status503(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn visits_list_visits_request(
        &self,
        input: VisitsListVisitsRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params("/visits", &input.params);
        Ok(SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: runtime::request_fields(&input.query)?,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_list_visits(
        &self,
        input: VisitsListVisitsRequest,
    ) -> Result<VisitsListVisitsResponses, SdkError> {
        let request = self.visits_list_visits_request(input).map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_LIST_VISITS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListVisitsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListVisitsResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListVisitsResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListVisitsResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListVisitsResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListVisitsResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListVisitsResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListVisitsResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn visits_create_visit_request(
        &self,
        input: VisitsCreateVisitRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        self.visits_create_visit_raw_request(VisitsCreateVisitRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input.body.map(|body| serde_json::to_string(&body)).transpose()?,
        })
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn visits_create_visit(
        &self,
        input: VisitsCreateVisitRequest,
    ) -> Result<VisitsCreateVisitResponses, SdkError> {
        let input = VisitsCreateVisitRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.visits_create_visit_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    pub fn visits_create_visit_raw_request(
        &self,
        input: VisitsCreateVisitRequest<String>,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params("/visits", &input.params);
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: runtime::request_fields(&input.headers)?,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_create_visit_raw(
        &self,
        input: VisitsCreateVisitRequest<String>,
    ) -> Result<VisitsCreateVisitResponses, SdkError> {
        let request = self
            .visits_create_visit_raw_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            201 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_CREATE_VISIT_STATUS201_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCreateVisitResponses::Status201(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCreateVisitResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCreateVisitResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCreateVisitResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCreateVisitResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCreateVisitResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCreateVisitResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCreateVisitResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn visits_list_patient_visits_request(
        &self,
        input: VisitsListPatientVisitsRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        Ok(
            self
                .visits_list_patient_visits_raw_request(VisitsListPatientVisitsRequest::<
                    String,
                > {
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
    pub async fn visits_list_patient_visits(
        &self,
        input: VisitsListPatientVisitsRequest,
    ) -> Result<VisitsListPatientVisitsResponses, SdkError> {
        let input = VisitsListPatientVisitsRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.visits_list_patient_visits_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    #[must_use]
    pub fn visits_list_patient_visits_raw_request(
        &self,
        input: VisitsListPatientVisitsRequest<String>,
    ) -> SdkRequest {
        let path = runtime::path_with_params("/visits/for-patient", &input.params);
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
    pub async fn visits_list_patient_visits_raw(
        &self,
        input: VisitsListPatientVisitsRequest<String>,
    ) -> Result<VisitsListPatientVisitsResponses, SdkError> {
        let request = self.visits_list_patient_visits_raw_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_LIST_VISITS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListPatientVisitsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListPatientVisitsResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListPatientVisitsResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListPatientVisitsResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListPatientVisitsResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListPatientVisitsResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListPatientVisitsResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsListPatientVisitsResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn visits_get_visit_request(
        &self,
        input: VisitsGetVisitRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/visits/{id}",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_get_visit(
        &self,
        input: VisitsGetVisitRequest,
    ) -> Result<VisitsGetVisitResponses, SdkError> {
        let request = self.visits_get_visit_request(input).map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_CREATE_VISIT_STATUS201_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsGetVisitResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsGetVisitResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsGetVisitResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsGetVisitResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsGetVisitResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsGetVisitResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsGetVisitResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsGetVisitResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn visits_cancel_visit_request(
        &self,
        input: VisitsCancelVisitRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/visits/{id}/cancel",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_cancel_visit(
        &self,
        input: VisitsCancelVisitRequest,
    ) -> Result<VisitsCancelVisitResponses, SdkError> {
        let request = self.visits_cancel_visit_request(input).map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_CREATE_VISIT_STATUS201_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCancelVisitResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCancelVisitResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCancelVisitResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCancelVisitResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCancelVisitResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCancelVisitResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCancelVisitResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCancelVisitResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn visits_send_visit_reminder_request(
        &self,
        input: VisitsSendVisitReminderRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/visits/{id}/remind",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_send_visit_reminder(
        &self,
        input: VisitsSendVisitReminderRequest,
    ) -> Result<VisitsSendVisitReminderResponses, SdkError> {
        let request = self
            .visits_send_visit_reminder_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_SEND_VISIT_REMINDER_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSendVisitReminderResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSendVisitReminderResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSendVisitReminderResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSendVisitReminderResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSendVisitReminderResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSendVisitReminderResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSendVisitReminderResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSendVisitReminderResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn visits_complete_visit_request(
        &self,
        input: VisitsCompleteVisitRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        self.visits_complete_visit_raw_request(VisitsCompleteVisitRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input.body.map(|body| serde_json::to_string(&body)).transpose()?,
        })
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn visits_complete_visit(
        &self,
        input: VisitsCompleteVisitRequest,
    ) -> Result<VisitsCompleteVisitResponses, SdkError> {
        let input = VisitsCompleteVisitRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.visits_complete_visit_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    pub fn visits_complete_visit_raw_request(
        &self,
        input: VisitsCompleteVisitRequest<String>,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/visits/{id}/complete",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_complete_visit_raw(
        &self,
        input: VisitsCompleteVisitRequest<String>,
    ) -> Result<VisitsCompleteVisitResponses, SdkError> {
        let request = self
            .visits_complete_visit_raw_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_CREATE_VISIT_STATUS201_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCompleteVisitResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCompleteVisitResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCompleteVisitResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCompleteVisitResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCompleteVisitResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCompleteVisitResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCompleteVisitResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCompleteVisitResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn visits_check_claim_request(
        &self,
        input: VisitsCheckClaimRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/visits/{id}/claim-check",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_check_claim(
        &self,
        input: VisitsCheckClaimRequest,
    ) -> Result<VisitsCheckClaimResponses, SdkError> {
        let request = self.visits_check_claim_request(input).map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_CHECK_CLAIM_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCheckClaimResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCheckClaimResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCheckClaimResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCheckClaimResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCheckClaimResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCheckClaimResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCheckClaimResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsCheckClaimResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn visits_estimate_visit_request(
        &self,
        input: VisitsEstimateVisitRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        self.visits_estimate_visit_raw_request(VisitsEstimateVisitRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input.body.map(|body| serde_json::to_string(&body)).transpose()?,
        })
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn visits_estimate_visit(
        &self,
        input: VisitsEstimateVisitRequest,
    ) -> Result<VisitsEstimateVisitResponses, SdkError> {
        let input = VisitsEstimateVisitRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.visits_estimate_visit_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    pub fn visits_estimate_visit_raw_request(
        &self,
        input: VisitsEstimateVisitRequest<String>,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/visits/{id}/estimate",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_estimate_visit_raw(
        &self,
        input: VisitsEstimateVisitRequest<String>,
    ) -> Result<VisitsEstimateVisitResponses, SdkError> {
        let request = self
            .visits_estimate_visit_raw_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_ESTIMATE_VISIT_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsEstimateVisitResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsEstimateVisitResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsEstimateVisitResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsEstimateVisitResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsEstimateVisitResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsEstimateVisitResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsEstimateVisitResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsEstimateVisitResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn visits_summarize_visit_request(
        &self,
        input: VisitsSummarizeVisitRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/visits/{id}/summary",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn visits_summarize_visit(
        &self,
        input: VisitsSummarizeVisitRequest,
    ) -> Result<VisitsSummarizeVisitResponses, SdkError> {
        let request = self
            .visits_summarize_visit_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            202 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::VISITS_CREATE_VISIT_STATUS201_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSummarizeVisitResponses::Status202(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSummarizeVisitResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSummarizeVisitResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSummarizeVisitResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSummarizeVisitResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSummarizeVisitResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSummarizeVisitResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(VisitsSummarizeVisitResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn platform_events_receive_platform_event_request(
        &self,
        input: PlatformEventsReceivePlatformEventRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        self.platform_events_receive_platform_event_raw_request(PlatformEventsReceivePlatformEventRequest::<
            String,
        > {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input.body.map(|body| serde_json::to_string(&body)).transpose()?,
        })
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn platform_events_receive_platform_event(
        &self,
        input: PlatformEventsReceivePlatformEventRequest,
    ) -> Result<PlatformEventsReceivePlatformEventResponses, SdkError> {
        let input = PlatformEventsReceivePlatformEventRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.platform_events_receive_platform_event_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    pub fn platform_events_receive_platform_event_raw_request(
        &self,
        input: PlatformEventsReceivePlatformEventRequest<String>,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/platform-events/{feature}",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn platform_events_receive_platform_event_raw(
        &self,
        input: PlatformEventsReceivePlatformEventRequest<String>,
    ) -> Result<PlatformEventsReceivePlatformEventResponses, SdkError> {
        let request = self
            .platform_events_receive_platform_event_raw_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PlatformEventsReceivePlatformEventResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PlatformEventsReceivePlatformEventResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PlatformEventsReceivePlatformEventResponses::Status401(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PlatformEventsReceivePlatformEventResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PlatformEventsReceivePlatformEventResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn compliance_erase_user_data_request(
        &self,
        input: ComplianceEraseUserDataRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/compliance/erase/{userId}",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "DELETE",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn compliance_erase_user_data(
        &self,
        input: ComplianceEraseUserDataRequest,
    ) -> Result<ComplianceEraseUserDataResponses, SdkError> {
        let request = self
            .compliance_erase_user_data_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::COMPLIANCE_ERASE_USER_DATA_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status404(body))
            }
            500 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::COMPLIANCE_ERASE_USER_DATA_STATUS500_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn compliance_export_user_data_request(
        &self,
        input: ComplianceExportUserDataRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/compliance/export/{userId}",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn compliance_export_user_data(
        &self,
        input: ComplianceExportUserDataRequest,
    ) -> Result<ComplianceExportUserDataResponses, SdkError> {
        let request = self
            .compliance_export_user_data_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::COMPLIANCE_EXPORT_USER_DATA_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status404(body))
            }
            500 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::COMPLIANCE_ERASE_USER_DATA_STATUS500_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn patients_list_patients_request(
        &self,
        input: PatientsListPatientsRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params("/patients", &input.params);
        Ok(SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: runtime::request_fields(&input.query)?,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn patients_list_patients(
        &self,
        input: PatientsListPatientsRequest,
    ) -> Result<PatientsListPatientsResponses, SdkError> {
        let request = self
            .patients_list_patients_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::PATIENTS_LIST_PATIENTS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsListPatientsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsListPatientsResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsListPatientsResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsListPatientsResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsListPatientsResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsListPatientsResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsListPatientsResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsListPatientsResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn patients_create_patient_request(
        &self,
        input: PatientsCreatePatientRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        self.patients_create_patient_raw_request(PatientsCreatePatientRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input.body.map(|body| serde_json::to_string(&body)).transpose()?,
        })
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn patients_create_patient(
        &self,
        input: PatientsCreatePatientRequest,
    ) -> Result<PatientsCreatePatientResponses, SdkError> {
        let input = PatientsCreatePatientRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.patients_create_patient_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    pub fn patients_create_patient_raw_request(
        &self,
        input: PatientsCreatePatientRequest<String>,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params("/patients", &input.params);
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: runtime::request_fields(&input.headers)?,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn patients_create_patient_raw(
        &self,
        input: PatientsCreatePatientRequest<String>,
    ) -> Result<PatientsCreatePatientResponses, SdkError> {
        let request = self
            .patients_create_patient_raw_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            201 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::PATIENTS_CREATE_PATIENT_STATUS201_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsCreatePatientResponses::Status201(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsCreatePatientResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsCreatePatientResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsCreatePatientResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsCreatePatientResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsCreatePatientResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsCreatePatientResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsCreatePatientResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn patients_get_patient_request(
        &self,
        input: PatientsGetPatientRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/patients/{id}",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn patients_get_patient(
        &self,
        input: PatientsGetPatientRequest,
    ) -> Result<PatientsGetPatientResponses, SdkError> {
        let request = self
            .patients_get_patient_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::PATIENTS_CREATE_PATIENT_STATUS201_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsGetPatientResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsGetPatientResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsGetPatientResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsGetPatientResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsGetPatientResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsGetPatientResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsGetPatientResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsGetPatientResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn patients_read_patient_record_request(
        &self,
        input: PatientsReadPatientRecordRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        Ok(
            self
                .patients_read_patient_record_raw_request(PatientsReadPatientRecordRequest::<
                    String,
                > {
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
    pub async fn patients_read_patient_record(
        &self,
        input: PatientsReadPatientRecordRequest,
    ) -> Result<PatientsReadPatientRecordResponses, SdkError> {
        let input = PatientsReadPatientRecordRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.patients_read_patient_record_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    #[must_use]
    pub fn patients_read_patient_record_raw_request(
        &self,
        input: PatientsReadPatientRecordRequest<String>,
    ) -> SdkRequest {
        let path = runtime::path_with_params("/patients/record", &input.params);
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
    pub async fn patients_read_patient_record_raw(
        &self,
        input: PatientsReadPatientRecordRequest<String>,
    ) -> Result<PatientsReadPatientRecordResponses, SdkError> {
        let request = self.patients_read_patient_record_raw_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::PATIENTS_CREATE_PATIENT_STATUS201_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsReadPatientRecordResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsReadPatientRecordResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsReadPatientRecordResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsReadPatientRecordResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsReadPatientRecordResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsReadPatientRecordResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsReadPatientRecordResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsReadPatientRecordResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn patients_set_reminder_preferences_request(
        &self,
        input: PatientsSetReminderPreferencesRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        self.patients_set_reminder_preferences_raw_request(PatientsSetReminderPreferencesRequest::<
            String,
        > {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input.body.map(|body| serde_json::to_string(&body)).transpose()?,
        })
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn patients_set_reminder_preferences(
        &self,
        input: PatientsSetReminderPreferencesRequest,
    ) -> Result<PatientsSetReminderPreferencesResponses, SdkError> {
        let input = PatientsSetReminderPreferencesRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.patients_set_reminder_preferences_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    pub fn patients_set_reminder_preferences_raw_request(
        &self,
        input: PatientsSetReminderPreferencesRequest<String>,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/patients/{id}/reminder-preferences",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "PUT",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn patients_set_reminder_preferences_raw(
        &self,
        input: PatientsSetReminderPreferencesRequest<String>,
    ) -> Result<PatientsSetReminderPreferencesResponses, SdkError> {
        let request = self
            .patients_set_reminder_preferences_raw_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::PATIENTS_SET_REMINDER_PREFERENCES_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsSetReminderPreferencesResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsSetReminderPreferencesResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsSetReminderPreferencesResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsSetReminderPreferencesResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsSetReminderPreferencesResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsSetReminderPreferencesResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsSetReminderPreferencesResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(PatientsSetReminderPreferencesResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn internal_sweep_reminders_request(
        &self,
        input: InternalSweepRemindersRequest,
    ) -> SdkRequest {
        let path = runtime::path_with_params(
            "/internal/reminders/sweep",
            &::std::collections::BTreeMap::new(),
        );
        SdkRequest {
            method: "POST",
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
    pub async fn internal_sweep_reminders(
        &self,
    ) -> Result<InternalSweepRemindersResponses, SdkError> {
        self.internal_sweep_reminders_with_options(
                InternalSweepRemindersRequest::default(),
            )
            .await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn internal_sweep_reminders_with_options(
        &self,
        input: InternalSweepRemindersRequest,
    ) -> Result<InternalSweepRemindersResponses, SdkError> {
        let request = self.internal_sweep_reminders_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_SWEEP_REMINDERS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSweepRemindersResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSweepRemindersResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSweepRemindersResponses::Status401(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSweepRemindersResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSweepRemindersResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn internal_seed_demo_request(
        &self,
        input: InternalSeedDemoRequest,
    ) -> SdkRequest {
        let path = runtime::path_with_params(
            "/internal/demo/seed",
            &::std::collections::BTreeMap::new(),
        );
        SdkRequest {
            method: "POST",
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
    pub async fn internal_seed_demo(
        &self,
    ) -> Result<InternalSeedDemoResponses, SdkError> {
        self.internal_seed_demo_with_options(InternalSeedDemoRequest::default()).await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn internal_seed_demo_with_options(
        &self,
        input: InternalSeedDemoRequest,
    ) -> Result<InternalSeedDemoResponses, SdkError> {
        let request = self.internal_seed_demo_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_SEED_DEMO_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSeedDemoResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSeedDemoResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSeedDemoResponses::Status401(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSeedDemoResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSeedDemoResponses::Status500(body))
            }
            502 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_SEED_DEMO_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalSeedDemoResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn internal_reset_demo_request(
        &self,
        input: InternalResetDemoRequest,
    ) -> SdkRequest {
        let path = runtime::path_with_params(
            "/internal/demo/reset",
            &::std::collections::BTreeMap::new(),
        );
        SdkRequest {
            method: "POST",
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
    pub async fn internal_reset_demo(
        &self,
    ) -> Result<InternalResetDemoResponses, SdkError> {
        self.internal_reset_demo_with_options(InternalResetDemoRequest::default()).await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn internal_reset_demo_with_options(
        &self,
        input: InternalResetDemoRequest,
    ) -> Result<InternalResetDemoResponses, SdkError> {
        let request = self.internal_reset_demo_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_SEED_DEMO_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalResetDemoResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalResetDemoResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalResetDemoResponses::Status401(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalResetDemoResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalResetDemoResponses::Status500(body))
            }
            502 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_SEED_DEMO_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalResetDemoResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn internal_get_reminder_contact_request(
        &self,
        input: InternalGetReminderContactRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/internal/visits/{id}/reminder-contact",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: runtime::request_fields(&input.query)?,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn internal_get_reminder_contact(
        &self,
        input: InternalGetReminderContactRequest,
    ) -> Result<InternalGetReminderContactResponses, SdkError> {
        let request = self
            .internal_get_reminder_contact_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_GET_REMINDER_CONTACT_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalGetReminderContactResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalGetReminderContactResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalGetReminderContactResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalGetReminderContactResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalGetReminderContactResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalGetReminderContactResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn internal_mark_reminder_sent_request(
        &self,
        input: InternalMarkReminderSentRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        self.internal_mark_reminder_sent_raw_request(InternalMarkReminderSentRequest::<
            String,
        > {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input.body.map(|body| serde_json::to_string(&body)).transpose()?,
        })
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn internal_mark_reminder_sent(
        &self,
        input: InternalMarkReminderSentRequest,
    ) -> Result<InternalMarkReminderSentResponses, SdkError> {
        let input = InternalMarkReminderSentRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.internal_mark_reminder_sent_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    pub fn internal_mark_reminder_sent_raw_request(
        &self,
        input: InternalMarkReminderSentRequest<String>,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/internal/visits/{id}/reminder-sent",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn internal_mark_reminder_sent_raw(
        &self,
        input: InternalMarkReminderSentRequest<String>,
    ) -> Result<InternalMarkReminderSentResponses, SdkError> {
        let request = self
            .internal_mark_reminder_sent_raw_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_MARK_REMINDER_SENT_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalMarkReminderSentResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalMarkReminderSentResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalMarkReminderSentResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalMarkReminderSentResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalMarkReminderSentResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalMarkReminderSentResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn internal_list_failed_summary_jobs_request(
        &self,
        input: InternalListFailedSummaryJobsRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/internal/summary-jobs/failed",
            &input.params,
        );
        Ok(SdkRequest {
            method: "GET",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: runtime::request_fields(&input.query)?,
            headers: input.headers,
            body: None,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn internal_list_failed_summary_jobs(
        &self,
        input: InternalListFailedSummaryJobsRequest,
    ) -> Result<InternalListFailedSummaryJobsResponses, SdkError> {
        let request = self
            .internal_list_failed_summary_jobs_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_LIST_FAILED_SUMMARY_JOBS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalListFailedSummaryJobsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalListFailedSummaryJobsResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalListFailedSummaryJobsResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalListFailedSummaryJobsResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalListFailedSummaryJobsResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalListFailedSummaryJobsResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn internal_requeue_summary_job_request(
        &self,
        input: InternalRequeueSummaryJobRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        self.internal_requeue_summary_job_raw_request(InternalRequeueSummaryJobRequest::<
            String,
        > {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input.body.map(|body| serde_json::to_string(&body)).transpose()?,
        })
    }
    /// Execute a schema-typed request. Raw encoded bytes require the explicit `_raw` method.
    pub async fn internal_requeue_summary_job(
        &self,
        input: InternalRequeueSummaryJobRequest,
    ) -> Result<InternalRequeueSummaryJobResponses, SdkError> {
        let input = InternalRequeueSummaryJobRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.internal_requeue_summary_job_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    pub fn internal_requeue_summary_job_raw_request(
        &self,
        input: InternalRequeueSummaryJobRequest<String>,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/internal/summary-jobs/{id}/requeue",
            &runtime::request_fields(&input.params)?,
        );
        Ok(SdkRequest {
            method: "POST",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        })
    }
    pub async fn internal_requeue_summary_job_raw(
        &self,
        input: InternalRequeueSummaryJobRequest<String>,
    ) -> Result<InternalRequeueSummaryJobResponses, SdkError> {
        let request = self
            .internal_requeue_summary_job_raw_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::INTERNAL_REQUEUE_SUMMARY_JOB_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalRequeueSummaryJobResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalRequeueSummaryJobResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalRequeueSummaryJobResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalRequeueSummaryJobResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalRequeueSummaryJobResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(InternalRequeueSummaryJobResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn clinic_profile_get_clinic_request(
        &self,
        input: ClinicProfileGetClinicRequest,
    ) -> SdkRequest {
        let path = runtime::path_with_params(
            "/clinic",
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
    pub async fn clinic_profile_get_clinic(
        &self,
    ) -> Result<ClinicProfileGetClinicResponses, SdkError> {
        self.clinic_profile_get_clinic_with_options(
                ClinicProfileGetClinicRequest::default(),
            )
            .await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn clinic_profile_get_clinic_with_options(
        &self,
        input: ClinicProfileGetClinicRequest,
    ) -> Result<ClinicProfileGetClinicResponses, SdkError> {
        let request = self.clinic_profile_get_clinic_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CLINIC_PROFILE_GET_CLINIC_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileGetClinicResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileGetClinicResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileGetClinicResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileGetClinicResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileGetClinicResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileGetClinicResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileGetClinicResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileGetClinicResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn clinic_profile_set_clinic_request(
        &self,
        input: ClinicProfileSetClinicRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        Ok(
            self
                .clinic_profile_set_clinic_raw_request(ClinicProfileSetClinicRequest::<
                    String,
                > {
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
    pub async fn clinic_profile_set_clinic(
        &self,
        input: ClinicProfileSetClinicRequest,
    ) -> Result<ClinicProfileSetClinicResponses, SdkError> {
        let input = ClinicProfileSetClinicRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.clinic_profile_set_clinic_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    #[must_use]
    pub fn clinic_profile_set_clinic_raw_request(
        &self,
        input: ClinicProfileSetClinicRequest<String>,
    ) -> SdkRequest {
        let path = runtime::path_with_params("/clinic", &input.params);
        SdkRequest {
            method: "PUT",
            url: format!("{}{}", self.runtime.base_url(), path),
            query: input.query,
            headers: input.headers,
            body: input.body,
            body_bytes: None,
            multipart: None,
            content_type: "application/json",
        }
    }
    pub async fn clinic_profile_set_clinic_raw(
        &self,
        input: ClinicProfileSetClinicRequest<String>,
    ) -> Result<ClinicProfileSetClinicResponses, SdkError> {
        let request = self.clinic_profile_set_clinic_raw_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::CLINIC_PROFILE_GET_CLINIC_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileSetClinicResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileSetClinicResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileSetClinicResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileSetClinicResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileSetClinicResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileSetClinicResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileSetClinicResponses::Status500(body))
            }
            502 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ClinicProfileSetClinicResponses::Status502(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
}
