//! LCU 웹소켓 구독. 필요한 이벤트만 `lcu://event` 로 화면에 보낸다.

use futures_util::{SinkExt, StreamExt};
use tauri::{AppHandle, Emitter};
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::http::header::AUTHORIZATION;
use tokio_tungstenite::{Connector, connect_async_tls_with_config};

use super::client::basic_auth_value;
use super::credentials::Credentials;
use super::events::{SUBSCRIBE_MESSAGE, parse_event_message};

pub const LCU_EVENT: &str = "lcu://event";

type BoxError = Box<dyn std::error::Error + Send + Sync>;

/// 웹소켓이 닫히거나 오류가 날 때까지 이벤트를 전달한다. 다시 붙는 건 감시 작업이 맡는다.
pub async fn forward_events(app: AppHandle, credentials: Credentials) -> Result<(), BoxError> {
    let mut request = format!("wss://127.0.0.1:{}/", credentials.port).into_client_request()?;
    request
        .headers_mut()
        .insert(AUTHORIZATION, basic_auth_value(&credentials.token)?);

    // 자체 서명 인증서 예외는 127.0.0.1 LCU 연결에만
    let tls = native_tls::TlsConnector::builder()
        .danger_accept_invalid_certs(true)
        .danger_accept_invalid_hostnames(true)
        .build()?;
    let (stream, _) =
        connect_async_tls_with_config(request, None, false, Some(Connector::NativeTls(tls)))
            .await?;
    let (mut sink, mut source) = stream.split();
    sink.send(Message::text(SUBSCRIBE_MESSAGE)).await?;

    while let Some(message) = source.next().await {
        if let Message::Text(text) = message?
            && let Some(event) = parse_event_message(&text)
        {
            app.emit(LCU_EVENT, event)?;
        }
    }
    Ok(())
}
