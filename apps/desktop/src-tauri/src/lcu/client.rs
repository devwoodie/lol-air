//! LCU HTTPS 클라이언트. 127.0.0.1 전용이며, 자체 서명 인증서 예외는 이 클라이언트에만 둔다.

use std::time::Duration;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use reqwest::header::{AUTHORIZATION, HeaderMap, HeaderValue};
use serde_json::Value;

use super::credentials::Credentials;
use super::error::LcuError;

const CONNECT_TIMEOUT: Duration = Duration::from_secs(1);
const REQUEST_TIMEOUT: Duration = Duration::from_secs(3);

#[derive(Debug, Clone)]
pub struct LcuClient {
    base_url: String,
    credentials: Credentials,
    http: reqwest::Client,
}

/// `riot:{token}` Basic 인증 헤더 값
pub fn basic_auth_value(token: &str) -> Result<HeaderValue, LcuError> {
    let encoded = STANDARD.encode(format!("riot:{token}"));
    let mut value = HeaderValue::from_str(&format!("Basic {encoded}"))
        .map_err(|e| LcuError::Request(e.to_string()))?;
    value.set_sensitive(true);
    Ok(value)
}

impl LcuClient {
    /// 실제 LCU(`https://127.0.0.1:{port}`)에 붙는 클라이언트
    pub fn connect(credentials: &Credentials) -> Result<Self, LcuError> {
        let base_url = format!("https://127.0.0.1:{}", credentials.port);
        Self::build(base_url, credentials, true)
    }

    /// 테스트용: 가짜 LCU 서버(http) 주소로 붙는다
    #[cfg(test)]
    pub fn with_base_url(base_url: &str, credentials: &Credentials) -> Result<Self, LcuError> {
        Self::build(base_url.to_owned(), credentials, false)
    }

    fn build(
        base_url: String,
        credentials: &Credentials,
        local_self_signed: bool,
    ) -> Result<Self, LcuError> {
        let mut headers = HeaderMap::new();
        headers.insert(AUTHORIZATION, basic_auth_value(&credentials.token)?);
        let http = reqwest::Client::builder()
            .default_headers(headers)
            .connect_timeout(CONNECT_TIMEOUT)
            .timeout(REQUEST_TIMEOUT)
            .danger_accept_invalid_certs(local_self_signed)
            .danger_accept_invalid_hostnames(local_self_signed)
            .build()?;
        Ok(Self {
            base_url,
            credentials: credentials.clone(),
            http,
        })
    }

    pub fn credentials(&self) -> &Credentials {
        &self.credentials
    }

    /// 본문 없는 POST (예: 매칭 수락)
    pub async fn post_empty(&self, path: &str) -> Result<(), LcuError> {
        self.http
            .post(format!("{}{path}", self.base_url))
            .send()
            .await?
            .error_for_status()?;
        Ok(())
    }

    /// JSON 본문을 보내고 응답 JSON 을 받는다. 본문 없는 응답(204 등)은 Null.
    pub async fn send_json(
        &self,
        method: reqwest::Method,
        path: &str,
        body: &Value,
    ) -> Result<Value, LcuError> {
        let response = self
            .http
            .request(method, format!("{}{path}", self.base_url))
            .json(body)
            .send()
            .await?
            .error_for_status()?;
        let bytes = response.bytes().await?;
        if bytes.is_empty() {
            return Ok(Value::Null);
        }
        Ok(serde_json::from_slice(&bytes)?)
    }

    pub async fn get_json(&self, path: &str) -> Result<Value, LcuError> {
        let response = self
            .http
            .get(format!("{}{path}", self.base_url))
            .send()
            .await?
            .error_for_status()?;
        Ok(response.json().await?)
    }
}
