//! 소환사 검색: 앱 → (이 모듈, reqwest) → 우리 검색 서버(apps/web) → Riot.
//! Riot 키는 서버에만 있고 앱은 모른다. 경기 상세는 SQLite 에 matchId 별로 영구 저장한다(끝난 경기).

pub mod api;
pub mod cache;
pub mod convert;
pub mod names;
pub mod state;
