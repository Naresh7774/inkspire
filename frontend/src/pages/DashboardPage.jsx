import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  BookMarked,
  Clock,
  Edit3,
  FileText,
  History,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { ArticleCard } from '../components/Articles/ArticleCard';
import { Avatar } from '../components/Common/Avatar';
import {
  analyticsApi,
  articleApi,
  authApi,
  engagementApi,
  userApi,
} from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCompactNumber, formatDate, formatRelativeTime } from '../utils/format';

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'stories';
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [storyStatus, setStoryStatus] = useState('published');
  const [stories, setStories] = useState([]);
  const [storyCounts, setStoryCounts] = useState({});
  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);

  // Profile & Settings form
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [website, setWebsite] = useState('');
  const [twitter, setTwitter] = useState('');
  const [github, setGithub] = useState('');
  const [settingsForm, setSettingsForm] = useState(null);
  const [categories, setCategories] = useState([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    setFullName(user.full_name || '');
    setUsername(user.username || '');
    setBio(user.bio || '');
    setWebsite(user.social_links?.website || '');
    setTwitter(user.social_links?.twitter || '');
    setGithub(user.social_links?.github || '');
  }, [user, navigate]);

  useEffect(() => {
    if (!user) return;
    if (activeTab === 'stories') {
      articleApi.myStories({ status: storyStatus, limit: 40 }).then((res) => {
        setStories(res.items || []);
        setStoryCounts(res.counts || {});
      });
    } else if (activeTab === 'bookmarks') {
      engagementApi.bookmarks({ limit: 40 }).then((res) => setBookmarks(res.items || []));
    } else if (activeTab === 'history') {
      engagementApi.history({ limit: 40 }).then((res) => setHistory(res.items || []));
    } else if (activeTab === 'stats') {
      analyticsApi.me().then(setAnalytics);
    } else if (activeTab === 'network') {
      Promise.all([userApi.followers(user.id), userApi.following(user.id)]).then(([f1, f2]) => {
        setFollowers(f1.items || []);
        setFollowing(f2.items || []);
      });
    } else if (activeTab === 'settings') {
      Promise.all([userApi.getSettings(), articleApi.categories()]).then(([s, cats]) => {
        setSettingsForm(s);
        setCategories(cats || []);
      });
    }
  }, [activeTab, storyStatus, user]);

  const handleDeleteStory = async (id) => {
    if (!window.confirm('Delete this story permanently?')) return;
    try {
      await articleApi.delete(id);
      setStories((prev) => prev.filter((s) => s.id !== id));
      showToast('Story deleted', 'info');
    } catch (err) {
      showToast(err.friendlyMessage || 'Delete failed', 'error');
    }
  };

  const handleClearHistory = async () => {
    await engagementApi.clearHistory();
    setHistory([]);
    showToast('Reading history cleared', 'info');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await userApi.updateProfile({
        full_name: fullName,
        username,
        bio,
        social_links: { website, twitter, github },
      });
      await refreshUser();
      showToast('Profile saved', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Update failed', 'error');
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await userApi.uploadAvatar(file);
      await refreshUser();
      showToast('Avatar updated', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Upload failed', 'error');
    }
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await userApi.uploadCover(file);
      await refreshUser();
      showToast('Profile cover updated', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Upload failed', 'error');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const updated = await userApi.updateSettings(settingsForm);
      setSettingsForm(updated);
      showToast('Account preferences saved', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not save preferences', 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Password change failed', 'error');
    }
  };

  const navItems = [
    { id: 'stories', label: 'Stories', icon: FileText },
    { id: 'bookmarks', label: 'Reading List', icon: BookMarked },
    { id: 'history', label: 'Reading History', icon: History },
    { id: 'stats', label: 'Stats & Analytics', icon: BarChart3 },
    { id: 'network', label: 'Audience', icon: Users },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <EditorialShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DFD5] pb-6">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold">Studio & Library</h1>
            <p className="text-sm text-[#5C5752] mt-1">
              Manage your stories, saved lists, reader analytics, and account settings.
            </p>
          </div>
          <Link
            to="/write"
            className="px-5 py-2.5 rounded-full bg-[#2A5C45] hover:bg-[#1E4533] text-[#FAF8F5] text-sm font-semibold transition-colors"
          >
            Write a story
          </Link>
        </div>

        {/* Navigation Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSearchParams({ tab: item.id })}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#1A1816] text-[#FAF8F5]'
                    : 'bg-[#FFFFFF] border border-[#E6DFD5] text-[#5C5752] hover:text-[#1A1816]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Stories Tab */}
        {activeTab === 'stories' && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 border-b border-[#E6DFD5]">
              {['published', 'draft', 'scheduled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStoryStatus(st)}
                  className={`py-2.5 text-sm font-medium capitalize border-b-2 ${
                    storyStatus === st ? 'border-[#B84A2F] text-[#1A1816]' : 'border-transparent text-[#8A837C]'
                  }`}
                >
                  {st} ({storyCounts[st] || 0})
                </button>
              ))}
            </div>

            {stories.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-10 text-center text-sm text-[#5C5752]">
                No {storyStatus} stories yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E6DFD5] bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl overflow-hidden">
                {stories.map((s) => (
                  <div key={s.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <Link
                        to={s.status === 'published' ? `/story/${s.slug}` : `/edit/${s.id}`}
                        className="font-serif text-xl font-semibold text-[#1A1816] hover:text-[#B84A2F] block truncate"
                      >
                        {s.title}
                      </Link>
                      <p className="text-xs text-[#8A837C]">
                        {s.status === 'scheduled' && s.scheduled_at && (
                          <span className="inline-flex items-center gap-1 text-[#B84A2F] font-medium mr-2">
                            <Clock className="w-3.5 h-3.5" /> Scheduled for {formatDate(s.scheduled_at, true)}
                          </span>
                        )}
                        Updated {formatRelativeTime(s.updated_at)} · {s.reading_time_minutes} min read
                        {s.status === 'published' && ` · ${s.views_count} views · ${s.claps_count} claps`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/edit/${s.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E6DFD5] hover:bg-[#F2EDE6] text-xs font-medium"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteStory(s.id)}
                        className="p-2 rounded-full text-[#8A837C] hover:text-[#B84A2F] hover:bg-[#F2EDE6]"
                        title="Delete story"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bookmarks Tab */}
        {activeTab === 'bookmarks' && (
          <div>
            {bookmarks.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-10 text-center text-sm text-[#5C5752]">
                Your Reading List is empty. Click the bookmark icon on any story to save it for later.
              </div>
            ) : (
              bookmarks.map((b) => (
                <ArticleCard
                  key={b.id}
                  article={{ ...b, is_bookmarked: true }}
                  onBookmarkChange={(id, isBm) => {
                    if (!isBm) setBookmarks((prev) => prev.filter((item) => item.id !== id));
                  }}
                />
              ))
            )}
          </div>
        )}

        {/* Reading History Tab */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            {history.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="text-xs font-semibold text-[#B84A2F] hover:underline"
                >
                  Clear reading history
                </button>
              </div>
            )}
            {history.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-10 text-center text-sm text-[#5C5752]">
                Stories you read will appear here with your reading progress.
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((h) => (
                  <Link
                    key={h.id}
                    to={`/story/${h.slug}`}
                    className="block bg-[#FFFFFF] border border-[#E6DFD5] hover:border-[#B84A2F] rounded-2xl p-5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-serif text-xl font-semibold text-[#1A1816]">{h.title}</p>
                        <p className="text-xs text-[#8A837C] mt-1">
                          By {h.author_name} · Read {formatRelativeTime(h.last_read_at)} · {h.progress_percent}% completed
                        </p>
                      </div>
                      <div className="w-24 h-2 rounded-full bg-[#F2EDE6] overflow-hidden shrink-0">
                        <div className="h-full bg-[#2A5C45]" style={{ width: `${h.progress_percent}%` }} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Stats Tab */}
        {activeTab === 'stats' && analytics && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {[
                { label: 'Total Views', value: formatCompactNumber(analytics.summary.total_views) },
                { label: 'Total Claps', value: formatCompactNumber(analytics.summary.total_claps) },
                { label: 'Responses', value: formatCompactNumber(analytics.summary.total_comments) },
                { label: 'Bookmarks', value: formatCompactNumber(analytics.summary.total_bookmarks) },
                { label: 'Followers', value: formatCompactNumber(analytics.summary.followers_count) },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8A837C]">{kpi.label}</p>
                  <p className="font-serif text-3xl font-semibold text-[#1A1816] mt-1">{kpi.value}</p>
                </div>
              ))}
            </div>

            <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
              <h3 className="font-serif text-xl font-semibold">Story Performance</h3>
              {analytics.top_articles?.length === 0 ? (
                <p className="text-sm text-[#8A837C]">Publish stories to see reader engagement metrics.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-[#8A837C] border-b border-[#E6DFD5]">
                      <tr>
                        <th className="py-2.5 pr-4">Story</th>
                        <th className="py-2.5 px-3">Views</th>
                        <th className="py-2.5 px-3">Claps</th>
                        <th className="py-2.5 px-3">Comments</th>
                        <th className="py-2.5 pl-3">Saves</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EDE6]">
                      {analytics.top_articles.map((a) => (
                        <tr key={a.id}>
                          <td className="py-3 pr-4 font-medium">
                            <Link to={`/story/${a.slug}`} className="hover:text-[#B84A2F]">{a.title}</Link>
                          </td>
                          <td className="py-3 px-3">{a.views_count}</td>
                          <td className="py-3 px-3">{a.claps_count}</td>
                          <td className="py-3 px-3">{a.comments_count}</td>
                          <td className="py-3 pl-3">{a.bookmarks_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Network Tab */}
        {activeTab === 'network' && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
              <h3 className="font-serif text-xl font-semibold">Followers ({followers.length})</h3>
              {followers.length === 0 ? (
                <p className="text-sm text-[#8A837C]">No followers yet.</p>
              ) : (
                followers.map((u) => (
                  <Link key={u.id} to={`/u/${u.username}`} className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#FAF8F5]">
                    <Avatar src={u.avatar_url} name={u.full_name} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{u.full_name}</p>
                      <p className="text-xs text-[#8A837C]">@{u.username}</p>
                    </div>
                  </Link>
                ))
              )}
            </div>
            <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
              <h3 className="font-serif text-xl font-semibold">Following ({following.length})</h3>
              {following.length === 0 ? (
                <p className="text-sm text-[#8A837C]">You are not following anyone yet.</p>
              ) : (
                following.map((u) => (
                  <Link key={u.id} to={`/u/${u.username}`} className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#FAF8F5]">
                    <Avatar src={u.avatar_url} name={u.full_name} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{u.full_name}</p>
                      <p className="text-xs text-[#8A837C]">@{u.username}</p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="grid lg:grid-cols-2 gap-8">
            <form onSubmit={handleSaveProfile} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-5">
              <h3 className="font-serif text-xl font-semibold">Public Profile</h3>
              <div className="flex flex-wrap items-center gap-4">
                <Avatar src={user?.avatar_url} name={user?.full_name} size="lg" />
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6DFD5] text-xs font-medium cursor-pointer hover:bg-[#F2EDE6]">
                    <Upload className="w-3.5 h-3.5" /> Change Avatar
                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6DFD5] text-xs font-medium cursor-pointer hover:bg-[#F2EDE6]">
                    <Upload className="w-3.5 h-3.5" /> Upload Cover
                    <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Full Name</label>
                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Username</label>
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Bio</label>
                <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm" />
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Website URL" className="px-3 py-2 rounded-xl border border-[#E6DFD5] text-xs" />
                <input type="text" value={twitter} onChange={(e) => setTwitter(e.target.value)} placeholder="Twitter / X" className="px-3 py-2 rounded-xl border border-[#E6DFD5] text-xs" />
                <input type="text" value={github} onChange={(e) => setGithub(e.target.value)} placeholder="GitHub" className="px-3 py-2 rounded-xl border border-[#E6DFD5] text-xs" />
              </div>
              <button type="submit" className="px-6 py-2.5 rounded-full bg-[#1A1816] text-[#FAF8F5] text-sm font-semibold">
                Save Profile
              </button>
            </form>

            <div className="space-y-6">
              {settingsForm && (
                <form onSubmit={handleSaveSettings} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
                  <h3 className="font-serif text-xl font-semibold">Preferences & Personalization</h3>
                  {[
                    ['notify_follows', 'Notify me when someone follows me'],
                    ['notify_claps', 'Notify me when readers clap for my stories'],
                    ['notify_comments', 'Notify me on new responses and replies'],
                    ['notify_publications', 'Notify me on publication invitations & decisions'],
                    ['show_reading_history', 'Track my reading history'],
                  ].map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(settingsForm[key])}
                        onChange={(e) => setSettingsForm((s) => ({ ...s, [key]: e.target.checked }))}
                        className="accent-[#B84A2F] w-4 h-4"
                      />
                    </label>
                  ))}

                  <div className="pt-2">
                    <p className="text-xs font-semibold uppercase text-[#5C5752] mb-2">Topics for your "For You" Feed</p>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((c) => {
                        const selected = (settingsForm.preferred_topics || []).includes(c.slug);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              setSettingsForm((s) => ({
                                ...s,
                                preferred_topics: selected
                                  ? s.preferred_topics.filter((x) => x !== c.slug)
                                  : [...(s.preferred_topics || []), c.slug],
                              }))
                            }
                            className={`px-3 py-1 rounded-full text-xs font-medium border ${
                              selected ? 'bg-[#1A1816] text-[#FAF8F5] border-[#1A1816]' : 'bg-[#FAF8F5] border-[#E6DFD5]'
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button type="submit" className="px-5 py-2 rounded-full bg-[#2A5C45] text-[#FAF8F5] text-sm font-semibold">
                    Save Preferences
                  </button>
                </form>
              )}

              <form onSubmit={handleChangePassword} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
                <h3 className="font-serif text-xl font-semibold">Security</h3>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (8+ chars)"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm"
                />
                <button type="submit" className="px-5 py-2 rounded-full border border-[#1A1816] text-sm font-semibold hover:bg-[#1A1816] hover:text-[#FAF8F5] transition-colors">
                  Change Password
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </EditorialShell>
  );
}
