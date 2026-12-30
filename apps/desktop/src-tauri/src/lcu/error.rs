use crate::error_body::{ErrorKind, serialize_as_error_body};
use thiserror::Error;

/// 화면에 넘기는 LCU 오류. `{ kind, message }` 로 직렬화된다.
#[derive(Debug, Error)]
pub enum LcuError {
    #[error("롤 클라이언트에 연결되어 있지 않습니다")]
    NotConnected,
    #[error("롤 클라이언트 요청 실패: {0}")]
    Request(String),
    #[error("롤 클라이언트 응답 상태 {0}")]
    Status(u16),
    #[error("롤 클라이언트 응답을 읽지 못했습니다: {0}")]
    Parse(String),
}

impl ErrorKind for LcuError {
    fn kind(&self) -> &'static str {
        match self {
            Self::NotConnected => "notConnected",
            Self::Request(_) => "request",
            Self::Status(_) => "status",
            Self::Parse(_) => "parse",
        }
    }
}

serialize_as_error_body!(LcuError);

impl From<reqwest::Error> for LcuError {
    fn from(error: reqwest::Error) -> Self {
        match error.status() {
            Some(status) => Self::Status(status.as_u16()),
            // 오류 문자열에 토큰이 들어가지 않도록 URL 을 지운다
            None => Self::Request(error.without_url().to_string()),
        }
    }
}

impl From<serde_json::Error> for LcuError {
    fn from(error: serde_json::Error) -> Self {
        Self::Parse(error.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 오류는_kind_와_전체_문구로_나간다() {
        assert_eq!(
            serde_json::to_value(LcuError::NotConnected).unwrap(),
            json!({ "kind": "notConnected", "message": "롤 클라이언트에 연결되어 있지 않습니다" })
        );
        assert_eq!(
            serde_json::to_value(LcuError::Status(404)).unwrap(),
            json!({ "kind": "status", "message": "롤 클라이언트 응답 상태 404" })
        );
    }
}
