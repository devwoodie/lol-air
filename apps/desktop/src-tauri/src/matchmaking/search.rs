//! 매칭 대기 시간: `/lol-matchmaking/v1/search` 이벤트(필드 `searchState`·`timeInQueue`·`estimatedQueueTime` 은 확인 필요).
//! 화면은 시작 시각으로 1초마다 세고, 트레이는 분이 바뀔 때만 고친다.

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Mutex;

use crate::clock::now_millis;
use crate::lcu::events::LcuEvent;

pub const QUEUE_SEARCH_EVENT: &str = "matchmaking://search";

/// 찾는 중일 때 이벤트 값
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct QueueSearch {
    pub time_in_queue_sec: f64,
    pub estimated_sec: Option<f64>,
}

/// 화면·트레이에 쓰는 값: 찾기 시작한 시각(유닉스 ms)과 예상 시간(초)
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchSnapshot {
    pub started_at: u64,
    pub estimated_sec: Option<u64>,
}

/// 찾는 중이면 Some. 지우기 이벤트·다른 상태(Found·Invalid 등)·모양이 다르면 None
pub fn parse_search(event_type: &str, data: &Value) -> Option<QueueSearch> {
    if event_type == "Delete" {
        return None;
    }
    let state = data.get("searchState")?.as_str()?;
    if !state.eq_ignore_ascii_case("Searching") {
        return None;
    }
    let seconds = |key: &str| data.get(key).and_then(Value::as_f64).filter(|s| *s >= 0.0);
    Some(QueueSearch {
        time_in_queue_sec: seconds("timeInQueue").unwrap_or(0.0),
        estimated_sec: seconds("estimatedQueueTime").filter(|s| *s > 0.0),
    })
}

pub fn to_snapshot(search: QueueSearch, now_ms: u64) -> SearchSnapshot {
    let elapsed_ms = (search.time_in_queue_sec * 1000.0).round() as u64;
    SearchSnapshot {
        started_at: now_ms.saturating_sub(elapsed_ms),
        estimated_sec: search.estimated_sec.map(|s| s.round() as u64),
    }
}

/// 화면에 다시 보낼지: 시작·끝, 예상 시간이 바뀜, 시작 시각이 2초 넘게 어긋남(매초 이벤트로 과하게 보내지 않게)
pub fn should_emit(previous: Option<&SearchSnapshot>, next: Option<&SearchSnapshot>) -> bool {
    match (previous, next) {
        (None, None) => false,
        (Some(a), Some(b)) => {
            a.estimated_sec != b.estimated_sec || a.started_at.abs_diff(b.started_at) > 2_000
        }
        _ => true,
    }
}

/// 트레이 메뉴 첫 줄 (분 단위)
pub fn tray_search_line(elapsed_sec: u64) -> String {
    match elapsed_sec / 60 {
        0 => "매칭 중".to_owned(),
        minutes => format!("매칭 중 {minutes}분"),
    }
}

#[derive(Default)]
struct Inner {
    current: Option<SearchSnapshot>,
    /// 트레이에 마지막으로 쓴 분 (찾는 중이 아니면 None)
    tray_minute: Option<u64>,
}

#[derive(Default)]
pub struct QueueSearchState {
    inner: Mutex<Inner>,
}

impl QueueSearchState {
    pub async fn current(&self) -> Option<SearchSnapshot> {
        self.inner.lock().await.current
    }

    /// 새 값으로 바꾸고 (화면에 보낼지, 트레이를 고칠지)
    async fn update(&self, next: Option<SearchSnapshot>, now_ms: u64) -> (bool, bool) {
        let mut inner = self.inner.lock().await;
        let emit = should_emit(inner.current.as_ref(), next.as_ref());
        let minute = next.map(|s| now_ms.saturating_sub(s.started_at) / 60_000);
        let tray = minute != inner.tray_minute;
        if emit {
            inner.current = next;
        } else if let (Some(current), Some(next)) = (inner.current.as_mut(), next) {
            current.estimated_sec = next.estimated_sec;
        }
        inner.tray_minute = minute;
        (emit, tray)
    }
}

/// 웹소켓 search 이벤트
pub async fn handle_search_event(app: &AppHandle, event: &LcuEvent) {
    let now = now_millis();
    let next = parse_search(&event.event_type, &event.data).map(|search| to_snapshot(search, now));
    set_search(app, next, now).await;
}

/// 연결이 끊기면 비운다
pub async fn clear_search(app: &AppHandle) {
    set_search(app, None, now_millis()).await;
}

async fn set_search(app: &AppHandle, next: Option<SearchSnapshot>, now: u64) {
    let state = app.state::<QueueSearchState>();
    let (emit, tray) = state.update(next, now).await;
    if emit {
        let _ = app.emit(QUEUE_SEARCH_EVENT, state.current().await);
    }
    if tray {
        crate::tray::refresh(app.clone()).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 찾는_중일_때만() {
        let searching = json!({ "searchState": "Searching", "timeInQueue": 151.4, "estimatedQueueTime": 180.0 });
        assert_eq!(
            parse_search("Update", &searching),
            Some(QueueSearch {
                time_in_queue_sec: 151.4,
                estimated_sec: Some(180.0)
            })
        );
        assert_eq!(parse_search("Delete", &searching), None);
        assert_eq!(
            parse_search("Update", &json!({ "searchState": "Found" })),
            None
        );
        assert_eq!(
            parse_search("Update", &json!({ "searchState": "Invalid" })),
            None
        );
        assert_eq!(parse_search("Update", &Value::Null), None);
        // 시간이 없거나 예상이 0 이면 0초·예상 없음
        assert_eq!(
            parse_search(
                "Create",
                &json!({ "searchState": "Searching", "estimatedQueueTime": 0 })
            ),
            Some(QueueSearch {
                time_in_queue_sec: 0.0,
                estimated_sec: None
            })
        );
    }

    #[test]
    fn 시작_시각과_예상() {
        let snapshot = to_snapshot(
            QueueSearch {
                time_in_queue_sec: 151.4,
                estimated_sec: Some(179.6),
            },
            1_000_000,
        );
        assert_eq!(
            snapshot,
            SearchSnapshot {
                started_at: 848_600,
                estimated_sec: Some(180)
            }
        );
    }

    #[test]
    fn 매초_이벤트는_보내지_않고_바뀔_때만() {
        let a = SearchSnapshot {
            started_at: 10_000,
            estimated_sec: Some(180),
        };
        let same_second = SearchSnapshot {
            started_at: 10_400,
            ..a
        };
        assert!(!should_emit(Some(&a), Some(&same_second)));
        assert!(should_emit(None, Some(&a)));
        assert!(should_emit(Some(&a), None));
        assert!(!should_emit(None, None));
        assert!(should_emit(
            Some(&a),
            Some(&SearchSnapshot {
                estimated_sec: Some(240),
                ..a
            })
        ));
        assert!(should_emit(
            Some(&a),
            Some(&SearchSnapshot {
                started_at: 20_000,
                ..a
            })
        ));
    }

    #[test]
    fn 트레이는_분_단위() {
        assert_eq!(tray_search_line(0), "매칭 중");
        assert_eq!(tray_search_line(59), "매칭 중");
        assert_eq!(tray_search_line(151), "매칭 중 2분");
    }

    #[tokio::test]
    async fn 트레이는_분이_바뀔_때만_고친다() {
        let state = QueueSearchState::default();
        let s = SearchSnapshot {
            started_at: 0,
            estimated_sec: None,
        };
        assert_eq!(state.update(Some(s), 1_000).await, (true, true));
        assert_eq!(state.update(Some(s), 30_000).await, (false, false));
        assert_eq!(state.update(Some(s), 61_000).await, (false, true));
        assert_eq!(state.update(None, 62_000).await, (true, true));
        assert_eq!(state.update(None, 63_000).await, (false, false));
    }
}
