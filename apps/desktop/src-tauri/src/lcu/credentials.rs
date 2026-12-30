//! LCU 접속 정보(포트·토큰) 찾기. 1순위 실행 중인 LeagueClientUx 프로세스 인자, 2순위 lockfile.

use thiserror::Error;

/// LCU 접속 정보. 토큰은 메모리에만 두고 로그·디스크에 남기지 않는다.
#[derive(Clone, PartialEq, Eq)]
pub struct Credentials {
    pub port: u16,
    pub token: String,
}

impl std::fmt::Debug for Credentials {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Credentials")
            .field("port", &self.port)
            .field("token", &"***")
            .finish()
    }
}

#[derive(Debug, Error, PartialEq, Eq)]
pub enum LockfileError {
    #[error("lockfile 형식이 맞지 않습니다")]
    InvalidFormat,
    #[error("lockfile 포트가 숫자가 아닙니다")]
    InvalidPort,
    #[error("lockfile 토큰이 비어 있습니다")]
    EmptyToken,
}

/// 프로세스 인자에서 `--app-port=`, `--remoting-auth-token=` 을 읽는다. 둘 중 하나라도 없으면 None.
pub fn parse_process_args<S: AsRef<str>>(args: &[S]) -> Option<Credentials> {
    let value_of = |key: &str| {
        args.iter()
            .map(|arg| arg.as_ref().trim_matches('"'))
            .find_map(|arg| arg.strip_prefix(key))
            .filter(|value| !value.is_empty())
    };
    let port = value_of("--app-port=")?.parse().ok()?;
    let token = value_of("--remoting-auth-token=")?.to_owned();
    Some(Credentials { port, token })
}

/// lockfile 내용 `이름:pid:port:password:protocol` 을 읽는다.
pub fn parse_lockfile(content: &str) -> Result<Credentials, LockfileError> {
    let parts: Vec<&str> = content.trim().split(':').collect();
    let [_name, _pid, port, token, _protocol] = parts.as_slice() else {
        return Err(LockfileError::InvalidFormat);
    };
    let port = port.parse().map_err(|_| LockfileError::InvalidPort)?;
    if token.is_empty() {
        return Err(LockfileError::EmptyToken);
    }
    Ok(Credentials {
        port,
        token: (*token).to_owned(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 프로세스_인자에서_포트와_토큰을_읽는다() {
        let args = [
            "/Applications/League of Legends.app/Contents/LoL/LeagueClient.app/Contents/LoL/LeagueClientUx",
            "--riotclient-auth-token=other",
            "--app-port=54321",
            "--remoting-auth-token=abc-123_XYZ",
            "--locale=ko_KR",
        ];
        assert_eq!(
            parse_process_args(&args),
            Some(Credentials {
                port: 54321,
                token: "abc-123_XYZ".into()
            })
        );
    }

    #[test]
    fn 윈도우처럼_따옴표로_감싼_인자도_읽는다() {
        let args = ["\"--app-port=1234\"", "\"--remoting-auth-token=tok\""];
        assert_eq!(
            parse_process_args(&args),
            Some(Credentials {
                port: 1234,
                token: "tok".into()
            })
        );
    }

    #[test]
    fn 프로세스_인자에_값이_빠지면_none() {
        assert_eq!(parse_process_args(&["--app-port=1234"]), None);
        assert_eq!(parse_process_args(&["--remoting-auth-token=tok"]), None);
        assert_eq!(
            parse_process_args(&["--app-port=", "--remoting-auth-token=tok"]),
            None
        );
        assert_eq!(
            parse_process_args(&["--app-port=abc", "--remoting-auth-token=tok"]),
            None
        );
        assert_eq!(
            parse_process_args(&["--app-port=1234", "--remoting-auth-token="]),
            None
        );
    }

    #[test]
    fn lockfile_을_읽는다() {
        assert_eq!(
            parse_lockfile("LeagueClient:12345:61234:s3cr3t:https\n"),
            Ok(Credentials {
                port: 61234,
                token: "s3cr3t".into()
            })
        );
    }

    #[test]
    fn lockfile_형식이_틀리면_오류() {
        assert_eq!(parse_lockfile(""), Err(LockfileError::InvalidFormat));
        assert_eq!(parse_lockfile("a:b:c"), Err(LockfileError::InvalidFormat));
        assert_eq!(
            parse_lockfile("a:1:port:pw:https"),
            Err(LockfileError::InvalidPort)
        );
        assert_eq!(
            parse_lockfile("a:1:123::https"),
            Err(LockfileError::EmptyToken)
        );
    }

    #[test]
    fn 디버그_출력에_토큰을_숨긴다() {
        let creds = Credentials {
            port: 1,
            token: "secret".into(),
        };
        assert!(!format!("{creds:?}").contains("secret"));
    }
}
