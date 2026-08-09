import request from './request';

/**
 * 알림 목록 조회
 * @param {object} [params]
 * @param {string} [params.cursor] - 다음 페이지 커서 (없으면 첫 페이지)
 * @param {number} [params.limit=10] - 조회 개수
 * @param {boolean} [params.unreadOnly=false] - 안 읽은 알림만 조회할지 여부
 */
export async function getNotifications({ cursor, limit, unreadOnly } = {}) {
  const params = new URLSearchParams();
  if (cursor) params.set('cursor', cursor);
  if (limit !== undefined) params.set('limit', limit);
  if (unreadOnly !== undefined) params.set('unreadOnly', unreadOnly);

  const query = params.toString();
  const response = await request(`/notifications${query ? `?${query}` : ''}`, 'GET');

  // 백엔드는 type을 소문자("like"/"comment"/"blind")로 내려주는데, SSE 쪽(NotificationProvider,
  // NotificationToastProvider)은 이미 대문자로 맞춰서 다루고 있고 NotificationCard도 대문자
  // 비교로 짜여 있어서, API 응답이 프론트에 들어오는 이 지점에서 미리 대문자로 맞춰준다.
  return {
    ...response,
    data: {
      ...response.data,
      notifications: response.data.notifications.map((n) => ({ ...n, type: n.type.toUpperCase() })),
    },
  };
}

/**
 * 알림 읽음 처리
 * @param {number} notificationId
 */
export function readNotification(notificationId) {
  return request(`/notifications/${notificationId}/read`, 'PATCH');
}

/**
 * 전체 알림 읽음 처리
 */
export function readAllNotifications() {
  return request('/notifications/read-all', 'PATCH');
}

/**
 * 알림 삭제
 * @param {number} notificationId
 */
export function deleteNotification(notificationId) {
  return request(`/notifications/${notificationId}`, 'DELETE');
}
