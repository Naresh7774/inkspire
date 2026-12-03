import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Globe, Settings, Sparkles, X } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { Avatar } from '../components/Common/Avatar';
import { ArticleCard } from '../components/Articles/ArticleCard';
import { articleApi, userApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCompactNumber, formatDate } from '../utils/format';

export function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState(null);
  const [articles, setArticles] = useState([]);
  const [tab, setTab] = useState('stories');
  const [loading, setLoading] = useState(true);

  const [followModal, setFollowModal] = useState(null); // 'followers' | 'following'
  const [followList, setFollowList] = useState([]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      userApi.profile(username),
      articleApi.feed({ author: username, tab: 'latest', limit: 30 }),
    ])
      .then(([prof, arts]) => {
        setProfile(prof);
        setArticles(arts.items || []);
      })
      .catch((err) => {
        showToast(err.friendlyMessage || 'Author not found', 'error');
        navigate('/');
      })
      .finally(() => setLoading(false));
  }, [username, navigate, showToast]);

  const handleFollowToggle = async () => {
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    try {
      if (profile.is_following) {
        const res = await userApi.unfollow(profile.id);
        setProfile((p) => ({ ...p, is_following: false, followers_count: res.followers_count }));
      } else {
        const res = await userApi.follow(profile.id);
        setProfile((p) => ({ ...p, is_following: true, followers_count: res.followers_count }));
        showToast(`Following ${profile.full_name}`, 'success');
      }
    } catch (err) {
      showToast(err.friendlyMessage || 'Action failed', 'error');
    }
  };

  const openFollowList = async (kind) => {
    setFollowModal(kind);
    try {
      const res =
        kind === 'followers'
          ? await userApi.followers(profile.id)
          : await userApi.following(profile.id);
      setFollowList(res.items || []);
    } catch {
      setFollowList([]);
    }
  };

  if (loading || !profile) {
    return (
      <EditorialShell>
        <div className="max-w-4xl mx-auto px-6 py-16 animate-pulse space-y-4">
          <div className="h-32 bg-[#EAE3D9] rounded-2xl" />
          <div className="h-8 w-56 bg-[#EAE3D9] rounded" />
        </div>
      </EditorialShell>
    );
  }

  const isMe = user && Number(user.id) === Number(profile.id);

  return (
    <EditorialShell>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Cover */}
        {profile.cover_url && (
          <div className="h-44 sm:h-56 rounded-2xl overflow-hidden border border-[#E6DFD5] mb-6">
            <img src={profile.cover_url} alt="" className="w-full h-full object-cover" />
          </div>
        )}

        {/* Profile Header */}
        <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
          <div className="flex items-start gap-5">
            <Avatar src={profile.avatar_url} name={profile.full_name} size="xl" verified={profile.is_verified} />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-serif text-3xl font-semibold text-[#1A1816]">{profile.full_name}</h1>
                {profile.membership_tier === 'premium' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#2A5C45]/10 text-[#2A5C45] text-xs font-semibold">
                    <Sparkles className="w-3 h-3" /> Patron
                  </span>
                )}
              </div>
              <p className="text-sm text-[#8A837C] font-mono">@{profile.username}</p>
              {profile.bio && <p className="text-sm text-[#5C5752] max-w-xl pt-1">{profile.bio}</p>}
              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#5C5752]">
                <button type="button" onClick={() => openFollowList('followers')} className="hover:text-[#1A1816]">
                  <strong className="text-[#1A1816]">{formatCompactNumber(profile.followers_count)}</strong> Followers
                </button>
                <button type="button" onClick={() => openFollowList('following')} className="hover:text-[#1A1816]">
                  <strong className="text-[#1A1816]">{formatCompactNumber(profile.following_count)}</strong> Following
                </button>
                <span>Joined {formatDate(profile.created_at, true)}</span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {isMe ? (
              <Link
                to="/dashboard?tab=settings"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-[#E6DFD5] hover:border-[#1A1816] text-sm font-medium"
              >
                <Settings className="w-4 h-4" /> Edit profile
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleFollowToggle}
                className={`px-6 py-2.5 rounded-full text-sm font-semibold border transition-colors ${
                  profile.is_following
                    ? 'bg-[#1A1816] text-[#FAF8F5] border-[#1A1816]'
                    : 'bg-[#2A5C45] text-[#FAF8F5] border-[#2A5C45] hover:bg-[#1E4533]'
                }`}
              >
                {profile.is_following ? 'Following' : 'Follow'}
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-6 border-b border-[#E6DFD5] mb-6">
          {['stories', 'publications', 'about'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-3 text-sm font-medium capitalize border-b-2 transition-colors ${
                tab === t ? 'border-[#1A1816] text-[#1A1816]' : 'border-transparent text-[#8A837C] hover:text-[#1A1816]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'stories' && (
          <div>
            {articles.length === 0 ? (
              <p className="text-sm text-[#5C5752] py-10 text-center bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl">
                No published stories yet.
              </p>
            ) : (
              articles.map((a) => <ArticleCard key={a.id} article={a} />)
            )}
          </div>
        )}

        {tab === 'publications' && (
          <div className="grid sm:grid-cols-2 gap-4">
            {(profile.publications || []).length === 0 ? (
              <p className="text-sm text-[#5C5752] col-span-2 py-10 text-center bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl">
                Not affiliated with any publications yet.
              </p>
            ) : (
              profile.publications.map((pub) => (
                <Link
                  key={pub.id}
                  to={`/pub/${pub.slug}`}
                  className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] hover:border-[#B84A2F] flex items-start gap-4 transition-colors"
                >
                  {pub.logo_url ? (
                    <img src={pub.logo_url} alt="" className="w-12 h-12 rounded-xl object-cover border border-[#E6DFD5]" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#F2EDE6] flex items-center justify-center">
                      <BookOpen className="w-5 h-5 text-[#5C5752]" />
                    </div>
                  )}
                  <div>
                    <p className="font-serif text-lg font-semibold text-[#1A1816]">{pub.name}</p>
                    <p className="text-xs text-[#8A837C] capitalize">{pub.role}</p>
                    {pub.tagline && <p className="text-xs text-[#5C5752] mt-1 line-clamp-2">{pub.tagline}</p>}
                  </div>
                </Link>
              ))
            )}
          </div>
        )}

        {tab === 'about' && (
          <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold">About {profile.full_name}</h3>
            <p className="text-sm text-[#5C5752] leading-relaxed">{profile.bio || 'This writer prefers to let their essays speak for themselves.'}</p>
            {profile.social_links && Object.keys(profile.social_links).length > 0 && (
              <div className="pt-3 border-t border-[#F2EDE6] flex flex-wrap gap-3">
                {Object.entries(profile.social_links).map(([k, v]) =>
                  v ? (
                    <span key={k} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F2EDE6] text-xs text-[#1A1816]">
                      <Globe className="w-3.5 h-3.5 text-[#5C5752]" />
                      <strong className="capitalize">{k}:</strong> {v}
                    </span>
                  ) : null
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Followers / Following Modal */}
      {followModal && (
        <div className="fixed inset-0 z-50 bg-[#1A1816]/40 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl max-w-md w-full max-h-[80vh] flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E6DFD5] flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold capitalize">{followModal}</h3>
              <button type="button" onClick={() => setFollowModal(null)} className="p-1 rounded-full hover:bg-[#F2EDE6]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3">
              {followList.length === 0 ? (
                <p className="text-sm text-[#8A837C] text-center py-6">No users here yet.</p>
              ) : (
                followList.map((u) => (
                  <Link
                    key={u.id}
                    to={`/u/${u.username}`}
                    onClick={() => setFollowModal(null)}
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#FAF8F5]"
                  >
                    <Avatar src={u.avatar_url} name={u.full_name} size="sm" verified={Boolean(u.is_verified)} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1A1816] truncate">{u.full_name}</p>
                      <p className="text-xs text-[#8A837C] truncate">@{u.username}</p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </EditorialShell>
  );
}
