//! 연결 상태. 대기(처음부터 클라이언트 없음) / 연결됨 / 끊김(연결됐다가 꺼짐).

use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ConnectionStatus {
    #[default]
    Waiting,
    Connected,
    Disconnected,
}

/// 감시 한 번의 결과(클라이언트가 준비됐는지)로 다음 상태를 정한다.
pub fn next_status(current: ConnectionStatus, ready: bool) -> ConnectionStatus {
    match (current, ready) {
        (_, true) => ConnectionStatus::Connected,
        (ConnectionStatus::Connected, false) => ConnectionStatus::Disconnected,
        (other, false) => other,
    }
}

#[cfg(test)]
mod tests {
    use super::ConnectionStatus::*;
    use super::*;

    #[test]
    fn 준비되면_연결됨() {
        assert_eq!(next_status(Waiting, true), Connected);
        assert_eq!(next_status(Disconnected, true), Connected);
        assert_eq!(next_status(Connected, true), Connected);
    }

    #[test]
    fn 연결됐다가_사라지면_끊김() {
        assert_eq!(next_status(Connected, false), Disconnected);
    }

    #[test]
    fn 연결된_적_없으면_대기_유지() {
        assert_eq!(next_status(Waiting, false), Waiting);
        assert_eq!(next_status(Disconnected, false), Disconnected);
    }

    #[test]
    fn 화면에는_소문자_카멜로_보낸다() {
        assert_eq!(serde_json::to_string(&Connected).unwrap(), "\"connected\"");
    }
}
