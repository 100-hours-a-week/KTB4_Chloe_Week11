import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import NotificationCard from './NotificationCard';
import NotificationToastStack from './NotificationToast';
import { makeDemoNotification } from './notificationMock';
import { getNotifications, readNotification, deleteNotification, readAllNotifications } from '../../api/notificationRequest';
import { useNotification } from '../../context/NotificationContext/useNotification';
import { useNotificationToast } from '../../context/NotificationToastContext/useNotificationToast';
import './NotificationPage.css';

// 목록 조회는 getNotifications로 실제 API 연동

function groupLabel(createdAt) {
  const date = new Date(createdAt);
  const now = new Date();
  const isToday = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();
  return isToday ? '오늘' : '이전 알림';
}

function NotificationPage() {
  const navigate = useNavigate();
  const { unreadCount, setUnreadCount } = useNotification();
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [banner, setBanner] = useState(null);
  const sentinelRef = useRef(null);
  const { toasts, push: pushToast, dismiss: dismissToast } = useNotificationToast();

  // 게시글 목록(useInfinitePosts)과 동일한 패턴: cursor/filter는 ref로 들고 있고,
  // fetchPage 하나로 첫 페이지 조회(reset)와 다음 페이지 이어붙이기(append)를 모두 처리한다.
  const cursorRef = useRef(null);
  const filterRef = useRef(filter);
  const hasMoreRef = useRef(true);
  const isFetchingRef = useRef(false);

  const fetchPage = useCallback(async (mode) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    setIsLoading(true);
    try {
      const { data } = await getNotifications({
        cursor: mode === 'reset' ? undefined : cursorRef.current ?? undefined,
        unreadOnly: filterRef.current === 'unread',
      });
      setNotifications((prev) => (mode === 'reset' ? data.notifications : [...prev, ...data.notifications]));
      cursorRef.current = data.nextCursor;
      hasMoreRef.current = Boolean(data.nextCursor);
      setHasMore(hasMoreRef.current);
    } catch (error) {
      console.error('알림 목록 조회 실패', error);
    } finally {
      isFetchingRef.current = false;
      setIsLoading(false);
    }
  }, []);

  // 필터가 바뀌면(전체 <-> 안 읽음) 처음부터 다시 조회한다
  useEffect(() => {
    filterRef.current = filter;
    cursorRef.current = null;
    hasMoreRef.current = true;
    fetchPage('reset');
  }, [filter, fetchPage]);

  const visible = useMemo(
    () => (filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications),
    [notifications, filter],
  );

  const groups = useMemo(() => {
    const map = new Map();
    visible.forEach((n) => {
      const label = groupLabel(n.createdAt);
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(n);
    });
    return Array.from(map.entries());
  }, [visible]);

  // 좋아요, 댓글 카드는 클릭 자체가 읽음 처리 트리거이자 게시글 이동이다. 블라인드 카드의 확인
  // 버튼도 같은 낙관적 읽음 처리를 한다. 둘 다 서버 응답을 기다리지 않고 그 자리에서 바로 반영한다.
  const markRead = (id) => {
    setNotifications((prev) => prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n)));
  };

  const handleActivate = (id) => {
    const target = notifications.find((n) => n.notificationId === id);
    if (!target) return;
    if (!target.isRead) {
      markRead(id);
      setUnreadCount((prev) => Math.max(0, prev - 1));
      readNotification(id).catch((error) => console.error('알림 읽음 처리 실패', error));
    }
    navigate(`/posts/${target.postId}`);
  };

  //블라인드 획인 버튼
  const handleConfirm = (id) => {
    markRead(id);
    setUnreadCount((prev) => Math.max(0, prev - 1));
    readNotification(id).catch((error) => console.error('알림 읽음 처리 실패', error));
  };

  const handleDelete = (id) => {
    setNotifications((prev) => prev.filter((n) => n.notificationId !== id));
    deleteNotification(id).catch((error) => console.error('알림 삭제 실패', error));
  };

  // 개별 읽음 처리와 동일하게 응답을 기다리지 않고 화면과 안 읽은 개수를 바로 반영한다.
  const handleReadAll = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    readAllNotifications().catch((error) => console.error('전체 읽음 처리 실패', error));
  };

  const bannerTimerRef = useRef(null);
  const showBanner = (text) => {
    setBanner(text);
    clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBanner(null), 1800);
  };

  const handleGoToNotifications = () => {
    document.querySelector('.notif-shell')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // 커서 기반 무한 스크롤. 게시글 목록과 동일하게 observer는 한 번만 만들고, fetchPage가
  // ref로 최신 cursor/filter를 읽기 때문에 스크롤할 때마다 다시 만들 필요가 없다.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return undefined;

    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting || !hasMoreRef.current) return;
      fetchPage('append');
    }, { rootMargin: '80px' });

    io.observe(sentinel);
    return () => io.disconnect();
  }, [fetchPage]);

  return (
    <div className="notif-shell">
      <header className="notif-header">
        <div className="notif-header-top">
          <h1 className="notif-title">
            알림 <span className="count">{unreadCount}</span>
          </h1>
          <button type="button" className="btn-read-all" onClick={handleReadAll}>
            모두 읽음 처리
          </button>
        </div>
        <div className="filter-chips" role="group" aria-label="알림 필터">
          <button
            type="button"
            className={`chip${filter === 'all' ? ' active' : ''}`}
            onClick={() => setFilter('all')}
          >
            전체
          </button>
          <button
            type="button"
            className={`chip${filter === 'unread' ? ' active' : ''}`}
            onClick={() => setFilter('unread')}
          >
            안 읽음
          </button>
        </div>
      </header>

      {/* 디자인 데모 전용 컨트롤. 실제 SSE 연동 시 이 블록은 제거한다 */}
      <div className="notif-demo-panel">
        <span className="notif-demo-label">테스트용 알림 발생 버튼</span>
        <span className="notif-demo-hint">좋아요는 토스트 대상이 아니라 버튼이 없다</span>
        <button type="button" onClick={() => pushToast(makeDemoNotification('COMMENT'))}>댓글 알림 하나 도착</button>
        <button type="button" onClick={() => pushToast(makeDemoNotification('BLIND'))}>블라인드 알림 하나 도착</button>
        <button
          type="button"
          onClick={() => {
            ['COMMENT', 'BLIND', 'COMMENT', 'BLIND'].forEach((t, i) => {
              setTimeout(() => pushToast(makeDemoNotification(t)), i * 150);
            });
          }}
        >
          연속 4개 도착 (초과 동작 확인)
        </button>
      </div>

      {!isLoading && groups.length === 0 && (
        <div className="notif-empty">
          <strong>{filter === 'unread' ? '안 읽은 알림이 없습니다.' : '받은 알림이 없습니다.'}</strong>
          새로운 좋아요, 댓글 소식이 오면 여기에 표시돼요.
        </div>
      )}

      {groups.map(([label, items]) => (
        <section className="notif-group" key={label}>
          <p className="notif-group-label">{label}</p>
          <ul className="notif-list">
            {items.map((n) => (
              <NotificationCard
                key={n.notificationId}
                notification={n}
                onActivate={handleActivate}
                onConfirm={handleConfirm}
                onDelete={handleDelete}
              />
            ))}
          </ul>
        </section>
      ))}

      <div className="scroll-sentinel" ref={sentinelRef} />
      {isLoading && notifications.length > 0 && <p className="load-status">이전 알림 불러오는 중…</p>}
      {!hasMore && notifications.length > 0 && <p className="load-status">모든 알림을 확인했습니다.</p>}

      {banner && <div className="notif-nav-banner">{banner}</div>}

      <NotificationToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        onCommentClick={(toast) => showBanner(`『${toast.postTitle}』 게시글로 이동합니다 (디자인 목업이라 실제 이동은 생략)`)}
        onGoToNotifications={handleGoToNotifications}
      />
    </div>
  );
}

export default NotificationPage;
