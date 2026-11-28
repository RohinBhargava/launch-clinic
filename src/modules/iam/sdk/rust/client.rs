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
    pub fn discovery_get_auth_methods_request(
        &self,
        input: DiscoveryGetAuthMethodsRequest,
    ) -> SdkRequest {
        let path = runtime::path_with_params(
            "/discovery/auth-methods",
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
    pub async fn discovery_get_auth_methods(
        &self,
    ) -> Result<DiscoveryGetAuthMethodsResponses, SdkError> {
        self.discovery_get_auth_methods_with_options(
                DiscoveryGetAuthMethodsRequest::default(),
            )
            .await
    }
    /// Invoke this operation with per-request transport headers.
    pub async fn discovery_get_auth_methods_with_options(
        &self,
        input: DiscoveryGetAuthMethodsRequest,
    ) -> Result<DiscoveryGetAuthMethodsResponses, SdkError> {
        let request = self.discovery_get_auth_methods_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(DiscoveryGetAuthMethodsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DiscoveryGetAuthMethodsResponses::Status400(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DiscoveryGetAuthMethodsResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DiscoveryGetAuthMethodsResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn user_surface_roles_request(
        &self,
        input: UserSurfaceRolesRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/user/{id}/surface-roles",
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
    pub async fn user_surface_roles(
        &self,
        input: UserSurfaceRolesRequest,
    ) -> Result<UserSurfaceRolesResponses, SdkError> {
        let request = self.user_surface_roles_request(input).map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::USER_SURFACE_ROLES_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceRolesResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceRolesResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceRolesResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceRolesResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceRolesResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceRolesResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn user_surface_permissions_request(
        &self,
        input: UserSurfacePermissionsRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/user/{id}/surface-permissions",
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
    pub async fn user_surface_permissions(
        &self,
        input: UserSurfacePermissionsRequest,
    ) -> Result<UserSurfacePermissionsResponses, SdkError> {
        let request = self
            .user_surface_permissions_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::USER_SURFACE_PERMISSIONS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfacePermissionsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfacePermissionsResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfacePermissionsResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfacePermissionsResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfacePermissionsResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfacePermissionsResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn user_surface_scoped_roles_request(
        &self,
        input: UserSurfaceScopedRolesRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/user/{id}/organizations/{organizationId}/sessions/{sessionId}/surface-roles",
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
    pub async fn user_surface_scoped_roles(
        &self,
        input: UserSurfaceScopedRolesRequest,
    ) -> Result<UserSurfaceScopedRolesResponses, SdkError> {
        let request = self
            .user_surface_scoped_roles_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::USER_SURFACE_ROLES_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedRolesResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedRolesResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedRolesResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedRolesResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedRolesResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedRolesResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Construct a transport request.
    pub fn user_surface_scoped_permissions_request(
        &self,
        input: UserSurfaceScopedPermissionsRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        let path = runtime::path_with_params(
            "/user/{id}/organizations/{organizationId}/sessions/{sessionId}/surface-permissions",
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
    pub async fn user_surface_scoped_permissions(
        &self,
        input: UserSurfaceScopedPermissionsRequest,
    ) -> Result<UserSurfaceScopedPermissionsResponses, SdkError> {
        let request = self
            .user_surface_scoped_permissions_request(input)
            .map_err(SdkError::Encode)?;
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::USER_SURFACE_PERMISSIONS_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedPermissionsResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedPermissionsResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedPermissionsResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedPermissionsResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedPermissionsResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(UserSurfaceScopedPermissionsResponses::Status500(body))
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
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceEraseUserDataResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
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
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status404(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(ComplianceExportUserDataResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
    /// Serialize a schema-typed body before constructing the transport request.
    pub fn demo_seed_demo_request(
        &self,
        input: DemoSeedDemoRequest,
    ) -> Result<SdkRequest, serde_json::Error> {
        Ok(
            self
                .demo_seed_demo_raw_request(DemoSeedDemoRequest::<String> {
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
    pub async fn demo_seed_demo(
        &self,
        input: DemoSeedDemoRequest,
    ) -> Result<DemoSeedDemoResponses, SdkError> {
        let input = DemoSeedDemoRequest::<String> {
            params: input.params,
            query: input.query,
            headers: input.headers,
            body: input
                .body
                .map(|body| serde_json::to_string(&body))
                .transpose()
                .map_err(SdkError::Encode)?,
        };
        self.demo_seed_demo_raw(input).await
    }
    /// Construct a transport request from explicitly encoded wire data.
    #[must_use]
    pub fn demo_seed_demo_raw_request(
        &self,
        input: DemoSeedDemoRequest<String>,
    ) -> SdkRequest {
        let path = runtime::path_with_params("/internal/demo/seed", &input.params);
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
    pub async fn demo_seed_demo_raw(
        &self,
        input: DemoSeedDemoRequest<String>,
    ) -> Result<DemoSeedDemoResponses, SdkError> {
        let request = self.demo_seed_demo_raw_request(input);
        let response = self.runtime.execute(request).await?;
        let status = response.status().as_u16();
        let _content_type = runtime::response_content_type(&response)?;
        match status {
            200 if _content_type == "application/json" => {
                let body = runtime::decode_json_response(
                        response,
                        schemas::DEMO_SEED_DEMO_STATUS200_BODY,
                        None,
                    )
                    .await?;
                Ok(DemoSeedDemoResponses::Status200(body))
            }
            400 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DemoSeedDemoResponses::Status400(body))
            }
            401 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DemoSeedDemoResponses::Status401(body))
            }
            403 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DemoSeedDemoResponses::Status403(body))
            }
            404 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DemoSeedDemoResponses::Status404(body))
            }
            409 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DemoSeedDemoResponses::Status409(body))
            }
            500 if _content_type == "text/plain" => {
                let body = runtime::decode_text_response(
                        response,
                        schemas::DISCOVERY_GET_AUTH_METHODS_STATUS400_BODY,
                        None,
                    )
                    .await?;
                Ok(DemoSeedDemoResponses::Status500(body))
            }
            _ => Err(SdkError::Contract("undeclared response status or content type")),
        }
    }
}
