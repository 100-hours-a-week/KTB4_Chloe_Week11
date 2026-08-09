import { useContext } from 'react';
import { NotificationToastContext } from './NotificationToastContext.js';

export function useNotificationToast() {
  const context = useContext(NotificationToastContext);

  if (!context) {
    throw new Error('useNotificationToast는 NotificationToastProvider 안에서만 사용할 수 있습니다.');
  }
  return context;
}
