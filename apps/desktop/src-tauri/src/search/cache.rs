//! 검색 경기 영구 캐시 (SQLite, matchId 별). 끝난 경기라 바뀌지 않아 지우지 않는다.

use std::path::Path;
use std::sync::Mutex;

use rusqlite::{Connection, OptionalExtension, params};

use super::convert::SearchMatch;

pub struct MatchCache {
    conn: Mutex<Connection>,
}

const SCHEMA: &str = "CREATE TABLE IF NOT EXISTS search_matches (
    match_id TEXT PRIMARY KEY,
    body TEXT NOT NULL,
    saved_at INTEGER NOT NULL
)";

impl MatchCache {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        Self::with_connection(Connection::open(path)?)
    }

    pub fn in_memory() -> rusqlite::Result<Self> {
        Self::with_connection(Connection::open_in_memory()?)
    }

    fn with_connection(conn: Connection) -> rusqlite::Result<Self> {
        conn.execute(SCHEMA, [])?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    /// 없거나 읽을 수 없으면 None (다시 받는다)
    pub fn get(&self, match_id: &str) -> Option<SearchMatch> {
        let conn = self.conn.lock().ok()?;
        let body: Option<String> = conn
            .query_row(
                "SELECT body FROM search_matches WHERE match_id = ?1",
                params![match_id],
                |row| row.get(0),
            )
            .optional()
            .ok()?;
        serde_json::from_str(&body?).ok()
    }

    /// 저장 실패는 무시한다 (다음에 다시 받으면 된다)
    pub fn put(&self, game: &SearchMatch, saved_at: i64) {
        let Ok(body) = serde_json::to_string(game) else {
            return;
        };
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute(
                "INSERT OR REPLACE INTO search_matches (match_id, body, saved_at) VALUES (?1, ?2, ?3)",
                params![game.match_id, body, saved_at],
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::search::convert::tests::search_match;

    #[test]
    fn 저장하고_다시_읽는다() {
        let cache = MatchCache::in_memory().unwrap();
        assert!(cache.get("KR_1").is_none());
        let game = search_match("KR_1", "me");
        cache.put(&game, 1);
        assert_eq!(cache.get("KR_1"), Some(game.clone()));
        // 같은 경기를 다시 넣어도 하나
        cache.put(&game, 2);
        assert_eq!(cache.get("KR_1"), Some(game));
    }

    #[test]
    fn 파일로_열면_다시_켜도_남는다() {
        let dir = std::env::temp_dir().join(format!("lol-air-cache-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("search.sqlite");
        let game = search_match("KR_9", "me");
        MatchCache::open(&path).unwrap().put(&game, 1);
        assert_eq!(MatchCache::open(&path).unwrap().get("KR_9"), Some(game));
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
