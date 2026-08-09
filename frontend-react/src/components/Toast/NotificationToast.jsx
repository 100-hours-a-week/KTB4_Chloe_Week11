import { useEffect, useRef } from 'react';
import { CommentIcon } from '../icons/StatIcons';
import { BlindBadgeIcon, BellIcon } from '../icons/NotificationIcons';
import { getProfileImageUrl } from '../../api/imageRequest';
import './NotificationToast.css';

const DURATION_MS = 2600;

// NotificationCard의 아바타 배색과 동일한 팔레트. 프로필 사진이 없는 댓글 알림의 이니셜 배경에 쓴다.
const AVATAR_PALETTE = [
  'linear-gradient(135deg,#FF6F61,#FF9B8F)',
  'linear-gradient(135deg,#4ECDC4,#7FE3DB)',
  'linear-gradient(135deg,#8C8681,#B4ACA6)',
  'linear-gradient(135deg,#E85A4F,#FFB3A6)',
];

function avatarColor(name) {
  if (!name) return undefined;
  return AVATAR_PALETTE[name.charCodeAt(0) % AVATAR_PALETTE.length];
}

// 댓글 토스트는 실제 프로필 사진(없으면 닉네임 이니셜)을 보여준다. 블라인드는 행위자가 없는
// 시스템 알림이라 사진이 없고, 초과 안내 토스트도 특정 알림이 아니라 둘 다 기존 아이콘을 쓴다.
function ToastIcon({ toast, isOverflow }) {
  if (isOverflow) return <BellIcon width={14} height={14} />;
  if (toast.type === 'BLIND') return <BlindBadgeIcon width={14} height={14} />;
  if (toast.type === 'COMMENT') {
    if (toast.actorProfileImage) {
      return <img className="notif-toast-avatar-img" src={getProfileImageUrl(toast.actorProfileImage)} alt="" />;
    }
    if (toast.actorNickname) {
      return (
        <span className="notif-toast-avatar-initial" style={{ background: avatarColor(toast.actorNickname) }}>
          {toast.actorNickname.slice(-2)}
        </span>
      );
    }
    return <CommentIcon width={14} height={14} />;
  }
  return null;
}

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
  // 서버가 완성해서 보내주는 message를 그대로 쓴다.
  const text = isOverflow ? '새로운 알림이 존재합니다' : toast.message;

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
        <ToastIcon toast={toast} isOverflow={isOverflow} />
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
