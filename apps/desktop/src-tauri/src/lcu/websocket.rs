//! LCU 웹소켓 구독. 필요한 이벤트만 `lcu://event` 로 화면에 보내고, 수락 창·챔피언 선택은 백엔드 처리로 넘긴다.

use futures_util::{SinkExt, StreamExt};
use tauri::{AppHandle, Emitter};
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::http::header::AUTHORIZATION;
use tokio_tungstenite::{Connector, connect_async_tls_with_config};

use super::client::{LcuClient, basic_auth_value};
use super::credentials::Credentials;
use super::events::{
    CHAMP_SELECT_SESSION_URI, GAMEFLOW_PHASE_URI, MATCH_HISTORY_URI_PREFIX, QUEUE_SEARCH_URI,
    READY_CHECK_URI, SUBSCRIBE_MESSAGE, parse_event_message,
};
use crate::matches::state::{MATCHES_CHANGED_EVENT, handle_gameflow_phase as handle_matches_phase};
use crate::matchmaking::handler::MatchmakingHandler;
use crate::runes::state::{handle_gameflow_phase, handle_session_event};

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

    // 구독한 뒤에 읽어야 그 사이 바뀐 단계를 놓치지 않는다
    if let Ok(client) = LcuClient::connect(&credentials) {
        crate::settings::lock::load_current_phase(&app, &client).await;
    }
    let mut matchmaking = MatchmakingHandler::default();
    let result = pump(&app, &mut source, &mut matchmaking).await;
    // 연결이 끊기면 매칭 대기 표시를 지우고 설정 잠금을 푼다
    crate::settings::lock::unlock(&app).await;
    crate::matchmaking::search::clear_search(&app).await;
    result
}

async fn pump<S>(
    app: &AppHandle,
    source: &mut S,
    matchmaking: &mut MatchmakingHandler,
) -> Result<(), BoxError>
where
    S: futures_util::Stream<Item = Result<Message, tokio_tungstenite::tungstenite::Error>> + Unpin,
{
    let app = app.clone();
    while let Some(message) = source.next().await {
        let Message::Text(text) = message? else {
            continue;
        };
        let Some(event) = parse_event_message(&text) else {
            continue;
        };
        match event.uri.as_str() {
            // 수락 창은 매초 갱신되므로 화면에는 matchmaking://ready-check 로 바뀐 것만 보낸다
            READY_CHECK_URI => matchmaking.handle(&app, &event).await,
            // 매초 오는 대기 시간은 matchmaking://search 로 바뀔 때만
            QUEUE_SEARCH_URI => crate::matchmaking::search::handle_search_event(&app, &event).await,
            uri if uri.starts_with(QUEUE_SEARCH_URI) => {}
            // 챔피언 선택은 champselect://changed 로 정리해서 보낸다
            CHAMP_SELECT_SESSION_URI => handle_session_event(&app, &event).await,
            GAMEFLOW_PHASE_URI => {
                crate::settings::lock::handle_gameflow_phase(&app, &event.data).await;
                handle_gameflow_phase(&app, &event.data).await;
                handle_matches_phase(&app, &event.data).await;
                crate::lp::tracker::handle_gameflow_phase(&app, &event.data).await;
                crate::updater::on_gameflow_phase(&app, &event.data).await;
                app.emit(LCU_EVENT, event)?;
            }
            uri if uri.starts_with(MATCH_HISTORY_URI_PREFIX) => {
                app.emit(MATCHES_CHANGED_EVENT, ())?;
            }
            _ => app.emit(LCU_EVENT, event)?,
        }
    }
    Ok(())
}
