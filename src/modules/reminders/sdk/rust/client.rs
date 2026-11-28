use std::fmt;
use forklaunch_universal_sdk as runtime;
use super::models::*;
type ClientRuntime = runtime::UniversalSdk;
#[derive(Clone)]
pub struct ForkLaunchClient {
    runtime: ClientRuntime,
}
impl fmt::Debug for ForkLaunchClient {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("ForkLaunchClient")
            .field("runtime", &self.runtime)
            .finish()
    }
}
impl ForkLaunchClient {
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
}
