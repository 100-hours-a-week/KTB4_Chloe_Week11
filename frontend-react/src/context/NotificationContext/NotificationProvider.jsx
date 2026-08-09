import { fetchEventSource } from '@microsoft/fetch-event-source';
import { useEffect, useState } from 'react';
import { NotificationContext } from './NotificationContext.js';
import { useAuth } from '../AuthContext/useAuth';
import { useNotificationToast } from '../NotificationToastContext/useNotificationToast';

const BASE_URL = import.meta.env.VITE_API_URL;

// SSE로 내려오는 이벤트 전부(init/like/comment/blind)가 unreadCount를 담고 있어서
// 이벤트 종류와 무관하게 unreadCount만 그대로 반영하면 된다.
const SSE_EVENT_NAMES = new Set(['init', 'like', 'comment', 'blind']);

// onerror에서 던지면 재시도를 완전히 멈춘다 (인증 실패처럼 재시도해봐야 소용없는 경우).
class FatalError extends Error {}
// onerror에서 던지면 재시도는 계속하되, 간격은 onerror가 반환하는 지수 백오프 값을 쓴다
// (일시적 네트워크/서버 오류. 예: 배포 중 backend가 잠깐 내려가 있는 경우).
class RetriableError extends Error {}

export function NotificationProvider({ children }) {
  const { isAuthenticated, accessToken } = useAuth();
  const { push: pushToast } = useNotificationToast();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    const controller = new AbortController();

    // fetch-event-source(2.0.1)는 onerror가 값을 안 돌려주면 재시도 간격을 고정 1초로 쓰고,
    // 서버가 SSE로 retry 필드를 내려줘야 그 값이 바뀐다. 근데 배포로 backend가 통째로 내려가
    // 있는 동안은 애초에 스트림 자체를 못 받아서 서버발 retry 필드로는 이 상황을 못 막는다.
    // 그래서 클라이언트에서 직접 지수 백오프를 준다: 1초 -> 2초 -> 4초 ... 최대 30초.
    // 연결이 한 번이라도 성공(onopen)하면 다시 0부터 시작한다.
    let retryCount = 0;
    const MAX_RETRY_INTERVAL_MS = 30000;

    fetchEventSource(`${BASE_URL}/notifications/subscribe`, {
      signal: controller.signal,
      openWhenHidden: true, // 탭이 백그라운드로 가도 연결을 유지한다
      headers: {
        // request.js와 동일하게 Authorization 헤더로 인증한다 (네이티브 EventSource는 커스텀
        // 헤더를 못 보내서 쿠키로 우회해야 했지만, fetch 기반이라 헤더를 그대로 실어 보낼 수 있다)
        Authorization: `Bearer ${accessToken}`,
      },

      async onopen(response) {
        if (response.ok) {
          retryCount = 0;
          return;
        }
        if (response.status === 401 || response.status === 403) {
          // 인증 만료: 기존 401 처리 흐름(재로그인 유도)을 그대로 태우고 재시도는 멈춘다
          window.dispatchEvent(new Event('auth:unauthorized'));
          throw new FatalError(`SSE 인증 실패: ${response.status}`);
        }
        throw new RetriableError(`SSE 연결 실패: ${response.status}`);
      },

      onmessage(event) {
        if (!SSE_EVENT_NAMES.has(event.event)) {
          return;
        }
        try {
          const payload = JSON.parse(event.data);
          setUnreadCount(payload.unreadCount);
          // 좋아요는 토스트 대상이 아니고, init도 실제 알림이 아니라 최초 접속 시 개수만 알려주는
          // 것이라 토스트로 안 띄운다. 댓글·블라인드만 message를 담아 보내므로 그 값을 그대로 쓴다.
          if (event.event === 'comment' || event.event === 'blind') {
            pushToast({
              type: event.event.toUpperCase(),
              postId: payload.postId,
              message: payload.message,
              // 블라인드는 행위자가 없는 알림이라 백엔드가 이 필드 자체를 안 보내고, 여기서도 undefined로 넘어간다
              actorNickname: payload.actorNickname,
              actorProfileImage: payload.actorProfileImage,
            });
          }
        } catch (e) {
          console.error('알림 페이로드 파싱 실패', e);
        }
      },

      onclose() {
        // 서버가 정상적으로 연결을 끊어도(emitter 타임아웃 등) 재연결을 시도해야 한다
        throw new RetriableError('SSE 연결이 서버 측에서 종료됨');
      },

      onerror(err) {
        // 401,403 에러일 경우에는 재시도 해도 의미가 없기 때문에 재시도 중단
        if (err instanceof FatalError) {
          throw err; // 다시 던져서 재시도를 중단시킨다
        }
        const delay = Math.min(1000 * 2 ** retryCount, MAX_RETRY_INTERVAL_MS);
        retryCount += 1;
        console.warn(`SSE 연결 오류, ${delay}ms 후 재시도합니다`, err);
        return delay; // 반환한 값이 다음 재시도 간격이 된다 (없으면 라이브러리 기본 고정 1초)
      },
    }).catch((err) => {
      if (!(err instanceof FatalError)) {
        console.error('SSE 연결이 예기치 않게 완전히 종료됐습니다', err);
      }
    });

    return () => controller.abort();
  }, [isAuthenticated, accessToken, pushToast]);

  // 로그아웃 상태에서는 내부에 남아있는 값과 무관하게 항상 0으로 노출한다.
  // 다음 로그인 시에는 SSE의 init 이벤트가 다시 실제 값으로 갱신해준다.
  //
  // setUnreadCount도 그대로 노출한다. 읽음/삭제/전체읽음처럼 사용자가 알림을 직접 처리하는
  // 액션은 서버 응답(혹은 SSE 이벤트)을 기다리지 않고 프론트에서 즉시 반영해야 하는데,
  // 그 값을 실제로 바꿀 방법이 이 setter 하나뿐이라 밖에서 쓸 수 있게 열어둔다.
  return (
    <NotificationContext.Provider value={{ unreadCount: isAuthenticated ? unreadCount : 0, setUnreadCount }}>
      {children}
    </NotificationContext.Provider>
  );
}
