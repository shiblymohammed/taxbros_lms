import { apiClient } from './api';

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  taskId: string | null;
  readAt: string | null;
  createdAt: string;
}

export const notificationsApi = {
  list: async (limit = 30) =>
    (
      await apiClient.get<{ items: AppNotification[]; unread: number }>('/notifications', {
        params: { limit },
      })
    ).data,
  unreadCount: async () =>
    (await apiClient.get<{ unread: number }>('/notifications/unread-count')).data.unread,
  markRead: async (id: string) =>
    (await apiClient.patch<{ unread: number }>(`/notifications/${id}/read`)).data,
  markAllRead: async () =>
    (await apiClient.post<{ unread: number }>('/notifications/read-all')).data,
};

/** "5 min ago", "3 h ago", "2 Dec" */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
