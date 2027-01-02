//! 잠깐의 오류로 못 받은 추천 룬을 간격을 늘려 가며 다시 받는다.

use std::future::Future;
use std::time::Duration;

/// 다시 시도하는 간격 (합 15초). 챔피언 선택 안에서 끝날 만큼만
pub const RETRY_DELAYS: [Duration; 4] = [
    Duration::from_secs(1),
    Duration::from_secs(2),
    Duration::from_secs(4),
    Duration::from_secs(8),
];

/// 한 번 시도한 결과
pub enum Attempt<T> {
    Done(T),
    Failed,
    /// 챔피언이 바뀌었거나 챔피언 선택이 끝나 더 필요 없음
    Obsolete,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Outcome<T> {
    Done(T),
    /// 끝까지 못 받음
    GaveUp,
    Obsolete,
}

pub async fn retry<T, F, Fut>(delays: &[Duration], mut attempt: F) -> Outcome<T>
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Attempt<T>>,
{
    for delay in delays {
        tokio::time::sleep(*delay).await;
        match attempt().await {
            Attempt::Done(value) => return Outcome::Done(value),
            Attempt::Obsolete => return Outcome::Obsolete,
            Attempt::Failed => {}
        }
    }
    Outcome::GaveUp
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    const NO_WAIT: [Duration; 3] = [Duration::ZERO; 3];

    #[tokio::test]
    async fn 될_때까지_다시_하고_되면_멈춘다() {
        let tries = Cell::new(0);
        let outcome = retry(&NO_WAIT, || {
            tries.set(tries.get() + 1);
            let result = if tries.get() == 2 {
                Attempt::Done("룬")
            } else {
                Attempt::Failed
            };
            async { result }
        })
        .await;
        assert_eq!(outcome, Outcome::Done("룬"));
        assert_eq!(tries.get(), 2);
    }

    #[tokio::test]
    async fn 정한_횟수만큼만() {
        let tries = Cell::new(0);
        let outcome = retry(&NO_WAIT, || {
            tries.set(tries.get() + 1);
            async { Attempt::<()>::Failed }
        })
        .await;
        assert_eq!(outcome, Outcome::GaveUp);
        assert_eq!(tries.get(), 3);
    }

    #[tokio::test]
    async fn 필요_없어지면_바로_그만() {
        let tries = Cell::new(0);
        let outcome = retry(&NO_WAIT, || {
            tries.set(tries.get() + 1);
            async { Attempt::<()>::Obsolete }
        })
        .await;
        assert_eq!(outcome, Outcome::Obsolete);
        assert_eq!(tries.get(), 1);
    }
}
