import { useCallback, useRef, useState } from 'react';
import { NotificationToastContext } from './NotificationToastContext.js';

const MAX_ITEM_TOASTS = 3;

export function NotificationToastProvider({ children }) {
  //현재 화면에 떠 있는 토스트 목록
  const [toasts, setToasts] = useState([]);

  // 토스트를 구분하기 위한 시퀀스 번호
  // 값이 바뀔 때 마다 리렌더링 필요 없음
  const seqRef = useRef(0);

  // useCallback으로 참조를 고정한다. 안 그러면 토스트가 뜨거나 사라질 때마다(toasts가 바뀔 때마다)
  // push가 새 함수가 되고, 이걸 의존성 배열에 넣는 곳(NotificationProvider의 SSE effect)이 토스트
  // 하나 뜰 때마다 덩달아 재연결돼 버린다.
  const push = useCallback((notification) => {
    setToasts((prev) => {
      const itemCount = prev.filter((t) => t.kind === 'item').length;
      if (itemCount < MAX_ITEM_TOASTS) {
        seqRef.current += 1;
        return [...prev, {
          id: seqRef.current,
          kind: 'item',
          type: notification.type,
          postId: notification.postId,
          message: notification.message,
          actorNickname: notification.actorNickname,
          actorProfileImage: notification.actorProfileImage,
        }];
      }
      
      const hasOverflow = prev.some((t) => t.kind === 'overflow');
      if (hasOverflow) return prev; // 개수를 세지 않고 그대로 둔다
      seqRef.current += 1;
      return [...prev, { id: seqRef.current, kind: 'overflow' }];
    });
  }, []);

  const dismiss = useCallback((id) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  return (
    <NotificationToastContext.Provider value={{ toasts, push, dismiss }}>
      {children}
    </NotificationToastContext.Provider>
  );
}
