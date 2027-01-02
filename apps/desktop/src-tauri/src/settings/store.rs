//! 설정 저장: tauri-plugin-store 의 settings.json 하나.

use std::sync::Arc;

use tauri::{AppHandle, Wry};
use tauri_plugin_store::{Store, StoreExt};
use tokio::sync::RwLock;

use super::model::{Settings, SettingsError, SettingsPatch, apply_patch, from_stored};

pub const SETTINGS_FILE: &str = "settings.json";
const SETTINGS_KEY: &str = "settings";
/// 창을 닫았을 때 "계속 실행 중" 안내를 본 적 있는지 (설정 화면에는 없는 내부 값)
const TRAY_HINT_KEY: &str = "trayHintShown";
/// 자동 실행 기본 켜짐을 이미 적용했거나 사용자가 직접 골랐는지 (내부 값)
const AUTOSTART_DECIDED_KEY: &str = "autostartDecided";
pub const SETTINGS_CHANGED_EVENT: &str = "settings://changed";

pub struct SettingsState {
    settings: RwLock<Settings>,
    store: Arc<Store<Wry>>,
}

impl SettingsState {
    /// 저장된 설정을 읽는다. 없거나 틀리면 기본값.
    pub fn load(app: &AppHandle) -> tauri_plugin_store::Result<Self> {
        let store = app.store(SETTINGS_FILE)?;
        let settings = from_stored(store.get(SETTINGS_KEY));
        Ok(Self {
            settings: RwLock::new(settings),
            store,
        })
    }

    pub async fn get(&self) -> Settings {
        *self.settings.read().await
    }

    /// 검증 → 저장 → 메모리 갱신. 저장에 실패하면 바꾸지 않는다.
    pub async fn update(&self, patch: SettingsPatch) -> Result<Settings, SettingsError> {
        let mut current = self.settings.write().await;
        let next = apply_patch(*current, patch);
        let value = serde_json::to_value(next).map_err(|e| SettingsError::Save(e.to_string()))?;
        self.store.set(SETTINGS_KEY, value);
        self.store
            .save()
            .map_err(|e| SettingsError::Save(e.to_string()))?;
        *current = next;
        Ok(next)
    }

    /// 안내를 본 적 있는지 돌려주고, 없었으면 이제 봤다고 저장한다
    pub fn take_tray_hint_shown(&self) -> bool {
        let shown = self.flag(TRAY_HINT_KEY);
        if !shown {
            self.set_flag(TRAY_HINT_KEY);
        }
        shown
    }

    pub fn autostart_decided(&self) -> bool {
        self.flag(AUTOSTART_DECIDED_KEY)
    }

    pub fn mark_autostart_decided(&self) {
        if !self.autostart_decided() {
            self.set_flag(AUTOSTART_DECIDED_KEY);
        }
    }

    fn flag(&self, key: &str) -> bool {
        self.store
            .get(key)
            .and_then(|value| value.as_bool())
            .unwrap_or(false)
    }

    fn set_flag(&self, key: &str) {
        self.store.set(key, true);
        let _ = self.store.save();
    }
}
