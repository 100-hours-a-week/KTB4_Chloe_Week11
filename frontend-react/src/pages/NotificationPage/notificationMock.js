// 목록 조회는 실제 API(getNotifications)로 교체되어 이 파일에 남은 건 실시간 토스트 데모용
// 데이터뿐이다. makeNotification의 필드 구성은 NotificationListItemDto(백엔드)와 동일하게 맞춰뒀다.
import { truncateTitle } from '../../utils/format';

const minutesAgo = (min) => new Date(Date.now() - min * 60000).toISOString();

let seq = 100;
function makeNotification({ type, isRead, minutesAgo: min, postTitle, actorNickname, likeGroupCount }) {
  seq += 1;
  return {
    notificationId: seq,
    type,
    isRead,
    createdAt: minutesAgo(min),
    postId: type === 'BLIND' ? null : seq * 10,
    postTitle,
    actorNickname: actorNickname ?? null,
    actorProfileImage: null,
    likeGroupCount: likeGroupCount ?? null,
  };
}

// 실시간 토스트 데모 트리거용 데이터. 실제로는 SSE 페이로드로 들어온다.
export const TOAST_DEMO_ACTORS = ['윤소민', '강태오', '배지훈'];
export const TOAST_DEMO_POSTS = ['오늘 상체 운동 루틴 정리해봤어요', '단백질 쉐이크 직접 만들어 먹기', '헬스 3개월 전후 비교 사진'];

export function makeDemoNotification(type) {
  const postTitle = TOAST_DEMO_POSTS[Math.floor(Math.random() * TOAST_DEMO_POSTS.length)];
  const actorNickname = type === 'COMMENT' ? TOAST_DEMO_ACTORS[Math.floor(Math.random() * TOAST_DEMO_ACTORS.length)] : null;
  return makeNotification({ type, isRead: false, minutesAgo: 0, postTitle, actorNickname });
}

// 실제로는 서버가 알림 생성 시점에 이 문구를 완성해서 SSE payload(message 필드)로 그대로 내려준다.
// 프론트는 받은 문자열을 그대로 그리기만 하면 되고, 여기서는 데모를 위해 같은 규칙을 흉내만 낸다.
export function buildToastMessage(type, postTitle) {
  const truncated = truncateTitle(postTitle, 10);
  const suffix = type === 'COMMENT' ? '에 새 댓글이 달렸습니다.' : '이 신고 누적으로 블라인드 처리되었습니다.';
  return `${truncated}${suffix}`;
}
