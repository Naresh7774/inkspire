import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Star, Trash2 } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { adminApi, articleApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function AdminPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [articles, setArticles] = useState([]);
  const [publications, setPublications] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reports, setReports] = useState([]);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const loadAll = async () => {
    try {
      const [st, u, a, p, c, r] = await Promise.all([
        adminApi.stats(),
        adminApi.users({ limit: 50 }),
        adminApi.articles({ limit: 50 }),
        adminApi.publications(),
        articleApi.categories(),
        adminApi.reports(),
      ]);
      setStats(st);
      setUsers(u.items || []);
      setArticles(a.items || []);
      setPublications(p || []);
      setCategories(c || []);
      setReports(r || []);
    } catch (err) {
      showToast(err.friendlyMessage || 'Admin access required', 'error');
      navigate('/');
    }
  };

  useEffect(() => {
    if (!user || !['admin', 'moderator'].includes(user.role)) {
      navigate('/');
      return;
    }
    loadAll();
  }, [user]);

  const toggleUserSuspend = async (u) => {
    await adminApi.updateUser(u.id, { is_suspended: !u.is_suspended });
    showToast(`User ${u.is_suspended ? 'unsuspended' : 'suspended'}`, 'info');
    loadAll();
  };

  const toggleUserVerify = async (u) => {
    await adminApi.updateUser(u.id, { is_verified: !u.is_verified });
    showToast('Verification updated', 'success');
    loadAll();
  };

  const toggleFeatureArticle = async (a) => {
    await adminApi.updateArticle(a.id, { is_featured: !a.is_featured });
    showToast(a.is_featured ? 'Removed from Featured' : 'Marked as Featured', 'success');
    loadAll();
  };

  const handleDeleteArticle = async (id) => {
    if (!window.confirm('Remove this article permanently?')) return;
    await adminApi.deleteArticle(id);
    showToast('Article deleted', 'info');
    loadAll();
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await adminApi.createCategory({ name: newCatName, description: newCatDesc });
    setNewCatName('');
    setNewCatDesc('');
    showToast('Category created', 'success');
    loadAll();
  };

  const handleResolveReport = async (id, status) => {
    await adminApi.updateReport(id, { status });
    showToast(`Report marked ${status}`, 'success');
    loadAll();
  };

  return (
    <EditorialShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex items-center gap-3 border-b border-[#E6DFD5] pb-5">
          <Shield className="w-7 h-7 text-[#B84A2F]" />
          <div>
            <h1 className="font-serif text-3xl font-semibold">Platform Moderation & Admin</h1>
            <p className="text-xs text-[#8A837C]">Manage users, featured stories, publications, categories, and reports.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {['overview', 'users', 'articles', 'publications', 'categories', 'reports'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-full text-xs font-semibold capitalize ${
                tab === t ? 'bg-[#1A1816] text-[#FAF8F5]' : 'bg-[#FFFFFF] border border-[#E6DFD5] text-[#5C5752]'
              }`}
            >
              {t} {t === 'reports' && stats?.open_reports > 0 ? `(${stats.open_reports})` : ''}
            </button>
          ))}
        </div>

        {tab === 'overview' && stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              ['Total Users', stats.users_total],
              ['Patron Members', stats.premium_users],
              ['Published Stories', stats.published_articles],
              ['Total Story Views', stats.total_views],
              ['Publications', stats.publications_total],
              ['Open Reports', stats.open_reports],
              ['Paid Subscriptions', stats.active_paid_subscriptions],
              ['All Drafts & Stories', stats.articles_total],
            ].map(([label, val]) => (
              <div key={label} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5">
                <p className="text-xs uppercase font-semibold text-[#8A837C]">{label}</p>
                <p className="font-serif text-3xl font-semibold mt-1">{val}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'users' && (
          <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-[#8A837C] border-b border-[#E6DFD5]">
                <tr>
                  <th className="p-4">User</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Tier</th>
                  <th className="p-4">Stories</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE6]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="p-4">
                      <p className="font-semibold">{u.full_name}</p>
                      <p className="text-xs text-[#8A837C]">@{u.username} · {u.email}</p>
                    </td>
                    <td className="p-4 capitalize">{u.role}</td>
                    <td className="p-4 capitalize">{u.membership_tier}</td>
                    <td className="p-4">{u.articles_count}</td>
                    <td className="p-4 flex items-center gap-2">
                      {user?.role === 'admin' && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleUserVerify(u)}
                            className="px-3 py-1 rounded-full border border-[#E6DFD5] text-xs"
                          >
                            {u.is_verified ? 'Unverify' : 'Verify'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleUserSuspend(u)}
                            className={`px-3 py-1 rounded-full text-xs font-medium ${
                              u.is_suspended ? 'bg-[#2A5C45] text-[#FAF8F5]' : 'bg-[#B84A2F]/10 text-[#B84A2F]'
                            }`}
                          >
                            {u.is_suspended ? 'Unsuspend' : 'Suspend'}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'articles' && (
          <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-[#8A837C] border-b border-[#E6DFD5]">
                <tr>
                  <th className="p-4">Title</th>
                  <th className="p-4">Author</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Views / Claps</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE6]">
                {articles.map((a) => (
                  <tr key={a.id}>
                    <td className="p-4 font-medium">
                      <Link to={`/story/${a.slug}`} className="hover:text-[#B84A2F]">{a.title}</Link>
                    </td>
                    <td className="p-4 text-xs">@{a.author_username}</td>
                    <td className="p-4 capitalize text-xs">{a.status}</td>
                    <td className="p-4 text-xs">{a.views_count} / {a.claps_count}</td>
                    <td className="p-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleFeatureArticle(a)}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs ${
                          a.is_featured ? 'bg-[#FDF0C4] text-[#1A1816] font-semibold' : 'border border-[#E6DFD5]'
                        }`}
                      >
                        <Star className="w-3 h-3" /> {a.is_featured ? 'Featured' : 'Feature'}
                      </button>
                      <button type="button" onClick={() => handleDeleteArticle(a.id)} className="p-1.5 text-[#8A837C] hover:text-[#B84A2F]">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'publications' && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {publications.map((p) => (
              <div key={p.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5 space-y-3">
                <Link to={`/pub/${p.slug}`} className="font-serif text-xl font-semibold hover:text-[#B84A2F]">
                  {p.name}
                </Link>
                <p className="text-xs text-[#8A837C]">Owner: @{p.owner_username} · {p.articles_count} stories</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await adminApi.updatePublication(p.id, { is_verified: !p.is_verified });
                      loadAll();
                    }}
                    className="px-3 py-1 rounded-full border border-[#E6DFD5] text-xs"
                  >
                    {p.is_verified ? 'Verified ✓' : 'Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminApi.updatePublication(p.id, { is_suspended: !p.is_suspended });
                      loadAll();
                    }}
                    className="px-3 py-1 rounded-full bg-[#B84A2F]/10 text-[#B84A2F] text-xs"
                  >
                    {p.is_suspended ? 'Restore' : 'Suspend'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'categories' && (
          <div className="space-y-6">
            <form onSubmit={handleCreateCategory} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5 flex flex-wrap gap-3">
              <input
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category name"
                className="px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm"
              />
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Short description"
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm"
              />
              <button type="submit" className="px-5 py-2 rounded-full bg-[#2A5C45] text-[#FAF8F5] text-sm font-semibold">
                Add Category
              </button>
            </form>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((c) => (
                <div key={c.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{c.name}</p>
                    <p className="text-xs text-[#8A837C]">{c.stories_count} stories</p>
                  </div>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await adminApi.deleteCategory(c.id);
                        loadAll();
                      }}
                      className="text-[#8A837C] hover:text-[#B84A2F]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'reports' && (
          <div className="space-y-3">
            {reports.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-10 text-center text-sm text-[#5C5752]">
                No content reports in queue.
              </div>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F2EDE6] text-[11px] font-semibold uppercase">
                      {r.target_type} #{r.target_id} · {r.reason} · {r.status}
                    </span>
                    <p className="text-sm text-[#1A1816]">{r.details || 'No additional notes'}</p>
                    <p className="text-xs text-[#8A837C]">Reported by @{r.reporter_username}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(r.id, 'resolved')}
                      className="px-3.5 py-1.5 rounded-full bg-[#2A5C45] text-[#FAF8F5] text-xs font-semibold"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(r.id, 'dismissed')}
                      className="px-3.5 py-1.5 rounded-full border border-[#E6DFD5] text-xs"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </EditorialShell>
  );
}
