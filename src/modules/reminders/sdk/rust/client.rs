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
    #[must_use]
    pub fn reminders_list_reminder_jobs_request(
        &self,
        input: RemindersListReminderJobsRequest,
    ) -> SdkRequest {
        let path = runtime::path_with_params(
            "/reminders",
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
    pub async fn reminders_list_reminder_jobs(
        &self,
    ) -> Result<RemindersListReminderJobsResponses, SdkError> {
        self.reminders_list_reminder_jobs_with_options(
                RemindersListReminderJobsRequest::default(),
            )
            .await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn reminders_list_reminder_jobs_with_options(
        &self,
        input: RemindersListReminderJobsRequest,
    ) -> Result<RemindersListReminderJobsResponses, SdkError> {
        let request = self.reminders_list_reminder_jobs_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::REMINDERS_LIST_REMINDER_JOBS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListReminderJobsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListReminderJobsResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListReminderJobsResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListReminderJobsResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListReminderJobsResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListReminderJobsResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn reminders_enqueue_reminder_request(
        &self,
        input: RemindersEnqueueReminderRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        Ok(
            self
                .reminders_enqueue_reminder_raw_request(RemindersEnqueueReminderRequest::<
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
    pub async fn reminders_enqueue_reminder(
        &self,
        input: RemindersEnqueueReminderRequest,
    ) -> Result<RemindersEnqueueReminderResponses, SdkError> {
        let input = RemindersEnqueueReminderRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.reminders_enqueue_reminder_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    #[must_use]
    pub fn reminders_enqueue_reminder_raw_request(
        &self,
        input: RemindersEnqueueReminderRequest<String>,
    ) -> SdkRequest {
        let path = runtime::path_with_params("/reminders", &input.params);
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
    pub async fn reminders_enqueue_reminder_raw(
        &self,
        input: RemindersEnqueueReminderRequest<String>,
    ) -> Result<RemindersEnqueueReminderResponses, SdkError> {
        let request = self.reminders_enqueue_reminder_raw_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::REMINDERS_ENQUEUE_REMINDER_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersEnqueueReminderResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersEnqueueReminderResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersEnqueueReminderResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersEnqueueReminderResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersEnqueueReminderResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersEnqueueReminderResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    #[must_use]
    pub fn reminders_list_dead_lettered_jobs_request(
        &self,
        input: RemindersListDeadLetteredJobsRequest,
    ) -> SdkRequest {
        let path = runtime::path_with_params(
            "/reminders/dead-letter",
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
    pub async fn reminders_list_dead_lettered_jobs(
        &self,
    ) -> Result<RemindersListDeadLetteredJobsResponses, SdkError> {
        self.reminders_list_dead_lettered_jobs_with_options(
                RemindersListDeadLetteredJobsRequest::default(),
            )
            .await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn reminders_list_dead_lettered_jobs_with_options(
        &self,
        input: RemindersListDeadLetteredJobsRequest,
    ) -> Result<RemindersListDeadLetteredJobsResponses, SdkError> {
        let request = self.reminders_list_dead_lettered_jobs_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::REMINDERS_LIST_REMINDER_JOBS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListDeadLetteredJobsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListDeadLetteredJobsResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListDeadLetteredJobsResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListDeadLetteredJobsResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListDeadLetteredJobsResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersListDeadLetteredJobsResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn reminders_requeue_reminder_job_request(
        &self,
        input: RemindersRequeueReminderJobRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/reminders/dead-letter/{id}/requeue",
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
    pub async fn reminders_requeue_reminder_job(
        &self,
        input: RemindersRequeueReminderJobRequest,
    ) -> Result<RemindersRequeueReminderJobResponses, SdkError> {
        let request = self
            .reminders_requeue_reminder_job_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::REMINDERS_REQUEUE_REMINDER_JOB_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersRequeueReminderJobResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersRequeueReminderJobResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersRequeueReminderJobResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersRequeueReminderJobResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersRequeueReminderJobResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::HEALTH_READINESS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(RemindersRequeueReminderJobResponses::Status500(body))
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
}
