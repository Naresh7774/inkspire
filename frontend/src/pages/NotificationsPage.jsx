import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { Avatar } from '../components/Common/Avatar';
import { notificationApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { formatRelativeTime } from '../utils/format';

export function NotificationsPage() {
  const { setUnreadCount } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await notificationApi.list({ limit: 40 });
      setItems(res.items || []);
      setUnreadCount(res.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id) => {
    await notificationApi.markRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await notificationApi.markAllRead();
    setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    setUnreadCount(0);
  };

  return (
    <EditorialShell>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E6DFD5] pb-5">
          <div className="flex items-center gap-3">
            <Bell className="w-6 h-6 text-[#B84A2F]" />
            <h1 className="font-serif text-3xl font-semibold">Notifications</h1>
          </div>
          {items.some((n) => !n.is_read) && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2A5C45] hover:underline"
            >
              <CheckCheck className="w-4 h-4" /> Mark all as read
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-[#8A837C]">Loading notifications…</p>
        ) : items.length === 0 ? (
          <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-10 text-center text-sm text-[#5C5752]">
            All quiet here. Claps, responses, followers, and publication invites will appear as they happen.
          </div>
        ) : (
          <div className="divide-y divide-[#E6DFD5] bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl overflow-hidden">
            {items.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.is_read && markRead(n.id)}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                  !n.is_read ? 'bg-[#FDF0C4]/25' : 'hover:bg-[#FAF8F5]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <Avatar src={n.actor_avatar} name={n.actor_name || 'Inkspire'} size="sm" />
                  <div className="space-y-1">
                    <Link
                      to={n.link || '/'}
                      onClick={() => !n.is_read && markRead(n.id)}
                      className="text-sm text-[#1A1816] hover:text-[#B84A2F] font-medium block"
                    >
                      {n.message}
                    </Link>
                    <p className="text-xs text-[#8A837C]">{formatRelativeTime(n.created_at)}</p>
                  </div>
                </div>
                {!n.is_read && <span className="w-2.5 h-2.5 rounded-full bg-[#B84A2F] mt-1.5 shrink-0" />}
              </div>
            ))}
          </div>
        )}
      </div>
    </EditorialShell>
  );
}
