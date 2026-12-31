//! 설정 저장: tauri-plugin-store 의 settings.json 하나.

use std::sync::Arc;

use tauri::{AppHandle, Wry};
use tauri_plugin_store::{Store, StoreExt};
use tokio::sync::RwLock;

use super::model::{Settings, SettingsError, SettingsPatch, apply_patch, from_stored};

pub const SETTINGS_FILE: &str = "settings.json";
const SETTINGS_KEY: &str = "settings";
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
}
