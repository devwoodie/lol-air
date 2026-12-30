//! 실제 PC 에서 LCU 접속 정보를 찾는다. 1순위 LeagueClientUx 프로세스 인자, 2순위 lockfile
//! (디버그 빌드는 mock lockfile → 기본 경로, 릴리스 빌드는 기본 경로만).

use std::path::PathBuf;

use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

use super::credentials::{Credentials, parse_lockfile, parse_process_args};

const PROCESS_NAMES: [&str; 2] = ["LeagueClientUx", "LeagueClientUx.exe"];

#[cfg(target_os = "macos")]
const LOCKFILE_PATHS: &[&str] = &["/Applications/League of Legends.app/Contents/LoL/lockfile"];
#[cfg(target_os = "windows")]
const LOCKFILE_PATHS: &[&str] = &[r"C:\Riot Games\League of Legends\lockfile"];
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
const LOCKFILE_PATHS: &[&str] = &[];

/// 프로세스 목록을 다시 만들지 않도록 System 을 붙잡아 둔다.
/// 프로세스 목록을 못 읽는 환경이면 lockfile 만 본다.
pub struct Discovery {
    system: Option<System>,
}

impl Default for Discovery {
    fn default() -> Self {
        Self {
            system: System::new().ok(),
        }
    }
}

impl Discovery {
    pub fn find(&mut self) -> Option<Credentials> {
        self.read_process_args().or_else(from_lockfile)
    }

    fn read_process_args(&mut self) -> Option<Credentials> {
        let system = self.system.as_mut()?;
        system.refresh_processes_specifics(
            ProcessesToUpdate::All,
            true,
            ProcessRefreshKind::nothing().with_cmd(UpdateKind::OnlyIfNotSet),
        );
        system
            .processes()
            .values()
            .filter(|process| {
                let name = process.name().to_string_lossy();
                PROCESS_NAMES.contains(&name.as_ref())
            })
            .find_map(|process| {
                let args: Vec<String> = process
                    .cmd()
                    .iter()
                    .map(|arg| arg.to_string_lossy().into_owned())
                    .collect();
                parse_process_args(&args)
            })
    }
}

fn from_lockfile() -> Option<Credentials> {
    read_first_lockfile(&lockfile_candidates())
}

/// 개발용 가짜 롤 클라이언트(`pnpm mock:lcu`)가 쓰는 lockfile. 디버그 빌드에만 들어간다.
/// Node 의 os.tmpdir() 와 같은 곳(macOS 는 $TMPDIR).
#[cfg(debug_assertions)]
fn mock_lockfile_path() -> PathBuf {
    std::env::temp_dir().join("lol-air-mock").join("lockfile")
}

/// lockfile 을 볼 순서. 디버그 빌드는 mock lockfile 이 맨 앞.
fn lockfile_candidates() -> Vec<PathBuf> {
    #[cfg(debug_assertions)]
    let first = Some(mock_lockfile_path());
    #[cfg(not(debug_assertions))]
    let first: Option<PathBuf> = None;

    first
        .into_iter()
        .chain(LOCKFILE_PATHS.iter().map(PathBuf::from))
        .collect()
}

/// 앞에서부터 읽을 수 있고 형식이 맞는 첫 lockfile
fn read_first_lockfile(paths: &[PathBuf]) -> Option<Credentials> {
    paths.iter().find_map(|path| {
        let content = std::fs::read_to_string(path).ok()?;
        parse_lockfile(&content).ok()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(not(debug_assertions))]
    #[test]
    fn 릴리스_빌드는_기본_경로만_본다() {
        let defaults: Vec<PathBuf> = LOCKFILE_PATHS.iter().map(PathBuf::from).collect();
        assert_eq!(lockfile_candidates(), defaults);
    }

    #[cfg(debug_assertions)]
    #[test]
    fn 디버그_빌드는_mock_lockfile_을_기본_경로보다_먼저_본다() {
        let candidates = lockfile_candidates();
        assert_eq!(
            candidates.first(),
            Some(&std::env::temp_dir().join("lol-air-mock").join("lockfile"))
        );
        let defaults: Vec<PathBuf> = LOCKFILE_PATHS.iter().map(PathBuf::from).collect();
        assert_eq!(&candidates[1..], defaults.as_slice());
    }

    #[test]
    fn 앞에서부터_읽을_수_있는_첫_lockfile_을_쓴다() {
        let dir =
            std::env::temp_dir().join(format!("lol-air-discovery-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let missing = dir.join("missing");
        let broken = dir.join("broken");
        let first = dir.join("first");
        let second = dir.join("second");
        std::fs::write(&broken, "not a lockfile").unwrap();
        std::fs::write(&first, "LeagueClient:1:1111:one:https").unwrap();
        std::fs::write(&second, "LeagueClient:2:2222:two:https").unwrap();

        let found = read_first_lockfile(&[missing, broken, first, second]);
        std::fs::remove_dir_all(&dir).unwrap();

        assert_eq!(
            found,
            Some(Credentials {
                port: 1111,
                token: "one".into()
            })
        );
    }
}
