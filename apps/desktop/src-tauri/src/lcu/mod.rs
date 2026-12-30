//! 롤 클라이언트(LCU) 연결: 접속 정보 찾기, HTTPS 요청, 웹소켓 이벤트, 연결 감시.

pub mod api;
pub mod client;
pub mod credentials;
pub mod discovery;
pub mod error;
pub mod events;
pub mod models;
pub mod status;
pub mod watcher;
pub mod websocket;
