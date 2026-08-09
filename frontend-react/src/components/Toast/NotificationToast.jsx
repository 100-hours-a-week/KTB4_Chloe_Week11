import { useEffect, useRef } from 'react';
import { CommentIcon } from '../icons/StatIcons';
import { BlindBadgeIcon, BellIcon } from '../icons/NotificationIcons';
// 데모 버튼(NotificationPage)이 만드는 토스트만 message가 없어서 이 흉내용 함수가 필요하다.
// 실제 SSE 연동 후 데모 패널을 지울 때 이 의존성도 같이 정리한다.
import { buildToastMessage } from '../../pages/NotificationPage/notificationMock';
import './NotificationToast.css';

const DURATION_MS = 2600;

// 개별 토스트 하나. 자체 타이머를 갖고 hover 시 멈췄다가 남은 시간만큼 이어서 진행한다.
function ToastItem({ toast, onDismiss }) {
  const timerRef = useRef(null);
  const remainingRef = useRef(DURATION_MS);
  const startedAtRef = useRef(null);

  useEffect(() => {
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => onDismiss(toast.id), DURATION_MS);
    return () => clearTimeout(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.id]);

  const handleMouseEnter = () => {
    clearTimeout(timerRef.current);
    remainingRef.current -= Date.now() - startedAtRef.current;
  };
  const handleMouseLeave = () => {
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => onDismiss(toast.id), Math.max(remainingRef.current, 300));
  };

  const isOverflow = toast.kind === 'overflow';
  const typeClass = isOverflow ? 'type-overflow' : toast.type === 'COMMENT' ? 'type-comment' : 'type-blind';
  // 실제 SSE 알림은 서버가 완성해서 보내주는 message를 그대로 쓴다. 데모 버튼으로 만든 토스트는
  // message가 없어서 그때만 데모용으로 흉내낸 문구(buildToastMessage)를 대신 쓴다.
  const text = isOverflow ? '새로운 알림이 존재합니다' : toast.message ?? buildToastMessage(toast.type, toast.postTitle);

  return (
    <div
      className={`notif-toast ${typeClass}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={() => onDismiss(toast.id, toast)}
      role="button"
      tabIndex={0}
    >
      <span className="notif-toast-icon">
        {isOverflow && <BellIcon width={14} height={14} />}
        {!isOverflow && toast.type === 'COMMENT' && <CommentIcon width={14} height={14} />}
        {!isOverflow && toast.type === 'BLIND' && <BlindBadgeIcon width={14} height={14} />}
      </span>
      <span className="notif-toast-text">{text}</span>
    </div>
  );
}

// 우측 상단 토스트 스택
function NotificationToastStack({ toasts, onDismiss, onCommentClick, onGoToNotifications }) {
  return (
    <div className="notif-toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          onDismiss={(id, dismissed) => {
            onDismiss(id);
            if (!dismissed) return;
            if (dismissed.kind === 'overflow' || dismissed.type === 'BLIND') onGoToNotifications();
            else onCommentClick(dismissed);
          }}
        />
      ))}
    </div>
  );
}

export default NotificationToastStack;
