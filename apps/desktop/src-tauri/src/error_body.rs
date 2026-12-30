//! 화면(React)으로 나가는 오류 모양: 항상 `{ kind, message }`.
//! serde 의 adjacently tagged enum(tag/content)은 값 없는 variant 를 `{ kind }` 만으로 내보내서
//! 화면의 스키마(message 필수)와 맞지 않았다. 그래서 모든 오류를 이 한 가지 모양으로 직렬화한다.

use serde::Serializer;
use serde::ser::SerializeStruct;

/// 오류 종류 이름 (camelCase, 화면이 분기에 쓴다)
pub trait ErrorKind: std::fmt::Display {
    fn kind(&self) -> &'static str;
}

/// `{ kind, message }` — message 는 사람이 읽는 전체 문구(Display)
pub fn serialize_error<E: ErrorKind, S: Serializer>(
    error: &E,
    serializer: S,
) -> Result<S::Ok, S::Error> {
    let mut body = serializer.serialize_struct("Error", 2)?;
    body.serialize_field("kind", error.kind())?;
    body.serialize_field("message", &error.to_string())?;
    body.end()
}

/// ErrorKind 를 구현한 오류에 Serialize 를 붙인다
macro_rules! serialize_as_error_body {
    ($type:ty) => {
        impl serde::Serialize for $type {
            fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
                $crate::error_body::serialize_error(self, serializer)
            }
        }
    };
}

pub(crate) use serialize_as_error_body;
