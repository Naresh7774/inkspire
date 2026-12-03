import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Flame, Sparkles, TrendingUp } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { ArticleCard } from '../components/Articles/ArticleCard';
import { Avatar } from '../components/Common/Avatar';
import { articleApi, userApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function HomePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState(user ? 'for_you' : 'featured');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [articles, setArticles] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [followedIds, setFollowedIds] = useState({});

  useEffect(() => {
    setTab(user ? 'for_you' : 'featured');
  }, [user?.id]);

  useEffect(() => {
    Promise.all([
      articleApi.categories(),
      articleApi.recommendedTags(10),
      userApi.recommended(5),
    ])
      .then(([cats, recTags, recAuthors]) => {
        setCategories(cats || []);
        setTags(recTags || []);
        setAuthors(recAuthors || []);
      })
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    articleApi
      .feed({ tab, category: selectedCategory || undefined, page: 1, limit: 10 })
      .then((res) => {
        if (!active) return;
        setArticles(res.items || []);
        setHasMore(Boolean(res.hasMore));
        setPage(1);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, selectedCategory, user?.id]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await articleApi.feed({
        tab,
        category: selectedCategory || undefined,
        page: nextPage,
        limit: 10,
      });
      setArticles((prev) => [...prev, ...(res.items || [])]);
      setHasMore(Boolean(res.hasMore));
      setPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleFollowToggle = async (authorId) => {
    if (!user) {
      showToast('Sign in to follow authors.', 'info');
      return;
    }
    const isCurrently = Boolean(followedIds[authorId]);
    try {
      if (isCurrently) {
        await userApi.unfollow(authorId);
        setFollowedIds((prev) => ({ ...prev, [authorId]: false }));
      } else {
        await userApi.follow(authorId);
        setFollowedIds((prev) => ({ ...prev, [authorId]: true }));
        showToast('Author followed!', 'success');
      }
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not update follow status', 'error');
    }
  };

  const tabs = user
    ? [
        { id: 'for_you', label: 'For You', icon: Sparkles },
        { id: 'following', label: 'Following', icon: Compass },
        { id: 'featured', label: 'Featured', icon: Flame },
        { id: 'trending', label: 'Trending', icon: TrendingUp },
        { id: 'latest', label: 'Latest', icon: null },
      ]
    : [
        { id: 'featured', label: 'Featured', icon: Flame },
        { id: 'trending', label: 'Trending', icon: TrendingUp },
        { id: 'latest', label: 'Latest', icon: null },
      ];

  const heroArticle = !selectedCategory && (tab === 'featured' || tab === 'for_you') ? articles[0] : null;
  const listArticles = heroArticle ? articles.slice(1) : articles;

  return (
    <EditorialShell>
      {/* Logged-out Editorial Masthead */}
      {!user && (
        <section className="border-b border-[#E6DFD5] bg-gradient-to-b from-[#F5EFE6] to-[#FAF8F5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E6DFD5] text-xs font-semibold uppercase tracking-widest text-[#B84A2F]">
                Inkspire · Where Every Story Finds Its Voice
              </span>
              <h1 className="font-serif text-4xl sm:text-6xl font-medium tracking-tight text-[#1A1816] leading-[1.08]">
                Essays and ideas worth your quiet attention.
              </h1>
              <p className="text-lg text-[#5C5752] max-w-xl leading-relaxed">
                A modern publishing and storytelling platform where writers create, publish, discover, and share meaningful stories.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/auth?mode=register"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1A1816] hover:bg-[#B84A2F] text-[#FAF8F5] text-sm font-semibold transition-colors"
                >
                  Start reading & writing <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/publications"
                  className="px-6 py-3 rounded-full border border-[#D5CCC0] hover:border-[#1A1816] text-sm font-semibold text-[#1A1816] transition-colors"
                >
                  Browse publications
                </Link>
              </div>
            </div>

            {heroArticle && (
              <div className="lg:col-span-5">
                <Link
                  to={`/story/${heroArticle.slug}`}
                  className="block group bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all"
                >
                  {heroArticle.cover_image_url && (
                    <img
                      src={heroArticle.cover_image_url}
                      alt={heroArticle.title}
                      className="w-full h-48 object-cover"
                    />
                  )}
                  <div className="p-6 space-y-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B84A2F]">
                      Editor’s Pick · {heroArticle.reading_time_minutes} min read
                    </span>
                    <h2 className="font-serif text-2xl font-semibold text-[#1A1816] group-hover:text-[#B84A2F] transition-colors leading-snug">
                      {heroArticle.title}
                    </h2>
                    <p className="text-sm text-[#5C5752] line-clamp-2">{heroArticle.subtitle || heroArticle.excerpt}</p>
                    <div className="pt-2 flex items-center gap-2 text-xs text-[#5C5752]">
                      <Avatar src={heroArticle.author_avatar} name={heroArticle.author_name} size="xs" />
                      <span className="font-medium text-[#1A1816]">{heroArticle.author_name}</span>
                    </div>
                  </div>
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Main Content + Editorial Sidebar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-10">
        {/* Left / Center Feed */}
        <div className="lg:col-span-8">
          {/* Feed Tabs */}
          <div className="flex items-center gap-2 border-b border-[#E6DFD5] overflow-x-auto pb-0.5 mb-5">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id && !selectedCategory;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory('');
                    setTab(t.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? 'border-[#1A1816] text-[#1A1816]'
                      : 'border-transparent text-[#8A837C] hover:text-[#1A1816]'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5 text-[#B84A2F]" />}
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Topic Filter Pills */}
          {categories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  !selectedCategory
                    ? 'bg-[#1A1816] text-[#FAF8F5]'
                    : 'bg-[#F2EDE6] text-[#5C5752] hover:bg-[#E6DFD5]'
                }`}
              >
                All topics
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedCategory === cat.slug
                      ? 'bg-[#1A1816] text-[#FAF8F5]'
                      : 'bg-[#F2EDE6] text-[#5C5752] hover:bg-[#E6DFD5]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {/* Stories Stream */}
          {loading ? (
            <div className="space-y-6 py-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="animate-pulse py-6 border-b border-[#E6DFD5] space-y-3">
                  <div className="h-3 w-36 bg-[#EAE3D9] rounded" />
                  <div className="h-6 w-3/4 bg-[#EAE3D9] rounded" />
                  <div className="h-4 w-full bg-[#F2EDE6] rounded" />
                </div>
              ))}
            </div>
          ) : articles.length === 0 ? (
            <div className="py-16 text-center bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-8 space-y-3">
              <p className="font-serif text-2xl text-[#1A1816]">No stories in this view yet</p>
              <p className="text-sm text-[#5C5752] max-w-md mx-auto">
                {tab === 'following'
                  ? 'Follow authors from the sidebar or Featured feed to populate your personal Following stream.'
                  : 'Be the first to publish an essay in this topic.'}
              </p>
              <Link
                to={user ? '/write' : '/auth?mode=register'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1A1816] text-[#FAF8F5] text-sm font-medium mt-2"
              >
                Write a story
              </Link>
            </div>
          ) : (
            <div>
              {user && heroArticle && (
                <div className="mb-4">
                  <ArticleCard article={heroArticle} featured />
                </div>
              )}
              {listArticles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}

              {hasMore && (
                <div className="pt-8 text-center">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="px-6 py-2.5 rounded-full border border-[#D5CCC0] hover:border-[#1A1816] text-sm font-medium text-[#1A1816] transition-colors"
                  >
                    {loadingMore ? 'Loading more stories…' : 'Load more stories'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Editorial Sidebar */}
        <aside className="lg:col-span-4 space-y-8 lg:pl-4">
          <div className="lg:sticky lg:top-24 space-y-8">
            {/* Recommended Topics */}
            <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A837C]">
                Recommended Topics
              </h3>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <Link
                    key={tag.id}
                    to={`/tag/${tag.slug}`}
                    className="px-3 py-1.5 rounded-full bg-[#F2EDE6] hover:bg-[#E6DFD5] text-xs font-medium text-[#1A1816] transition-colors"
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>
              <div className="pt-1">
                <Link to="/search?type=topics" className="text-xs font-semibold text-[#B84A2F] hover:underline">
                  Explore all topics →
                </Link>
              </div>
            </div>

            {/* Who to Follow */}
            <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A837C]">
                Voices to Follow
              </h3>
              <div className="space-y-4">
                {authors.map((a) => (
                  <div key={a.id} className="flex items-start justify-between gap-3">
                    <Link to={`/u/${a.username}`} className="flex items-start gap-3 min-w-0">
                      <Avatar src={a.avatar_url} name={a.full_name} size="sm" verified={Boolean(a.is_verified)} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1A1816] truncate hover:text-[#B84A2F]">
                          {a.full_name}
                        </p>
                        <p className="text-xs text-[#5C5752] line-clamp-2">{a.bio || `@${a.username}`}</p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleFollowToggle(a.id)}
                      className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                        followedIds[a.id]
                          ? 'bg-[#1A1816] text-[#FAF8F5] border-[#1A1816]'
                          : 'border-[#1A1816] text-[#1A1816] hover:bg-[#1A1816] hover:text-[#FAF8F5]'
                      }`}
                    >
                      {followedIds[a.id] ? 'Following' : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Membership Pitch */}
            {(!user || user.membership_tier !== 'premium') && (
              <div className="bg-[#1A1816] text-[#FAF8F5] rounded-2xl p-6 space-y-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#FDF0C4]">
                  <Sparkles className="w-3.5 h-3.5" /> Inkspire Patronage
                </span>
                <h3 className="font-serif text-xl font-medium">
                  Unlock every Patron essay and back independent writers.
                </h3>
                <p className="text-xs text-[#B7B0A8] leading-relaxed">
                  Read without limits and directly sustain thoughtful journalism and technical craft.
                </p>
                <Link
                  to="/membership"
                  className="inline-block mt-1 px-4 py-2 rounded-full bg-[#B84A2F] hover:bg-[#9E3C24] text-[#FAF8F5] text-xs font-semibold transition-colors"
                >
                  Explore membership
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>
    </EditorialShell>
  );
}
