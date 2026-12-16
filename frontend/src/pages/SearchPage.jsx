import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { ArticleCard } from '../components/Articles/ArticleCard';
import { Avatar } from '../components/Common/Avatar';
import { articleApi, searchApi } from '../api/services';

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const qParam = searchParams.get('q') || '';
  const typeParam = searchParams.get('type') || 'articles';

  const [queryInput, setQueryInput] = useState(qParam);
  const [tab, setTab] = useState(typeParam);
  const [sort, setSort] = useState('relevance');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    articleApi.categories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setQueryInput(qParam);
  }, [qParam]);

  useEffect(() => {
    if (!qParam.trim() && !category) return;
    setLoading(true);
    searchApi
      .search({ q: qParam, type: tab, sort, category: category || undefined, limit: 20 })
      .then(setResults)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [qParam, tab, sort, category]);

  const onSearchSubmit = (e) => {
    e.preventDefault();
    setSearchParams({ q: queryInput.trim(), type: tab });
  };

  const tabs = [
    { id: 'articles', label: 'Stories' },
    { id: 'authors', label: 'Authors' },
    { id: 'publications', label: 'Publications' },
    { id: 'topics', label: 'Topics' },
  ];

  return (
    <EditorialShell>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <form onSubmit={onSearchSubmit} className="relative">
          <Search className="w-5 h-5 text-[#8A837C] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search stories, authors, publications, or topics…"
            className="w-full pl-12 pr-28 py-3.5 rounded-full bg-[#FFFFFF] border border-[#E6DFD5] focus:border-[#B84A2F] outline-none text-base"
          />
          <button
            type="submit"
            className="absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2 rounded-full bg-[#1A1816] text-[#FAF8F5] text-xs font-semibold"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DFD5]">
          <div className="flex items-center gap-4">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setSearchParams({ q: qParam, type: t.id });
                }}
                className={`py-3 text-sm font-medium border-b-2 transition-colors ${
                  tab === t.id ? 'border-[#1A1816] text-[#1A1816]' : 'border-transparent text-[#8A837C] hover:text-[#1A1816]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'articles' && (
            <div className="flex items-center gap-2 pb-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-1.5 rounded-full bg-[#F2EDE6] text-xs outline-none"
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="px-3 py-1.5 rounded-full bg-[#F2EDE6] text-xs outline-none"
              >
                <option value="relevance">Most relevant</option>
                <option value="latest">Newest</option>
                <option value="claps">Most clapped</option>
              </select>
            </div>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-[#8A837C]">Searching Inkspire…</p>
        ) : (
          <>
            {tab === 'articles' && (
              <div>
                {(results.articles || []).length === 0 ? (
                  <p className="text-sm text-[#5C5752] py-10 text-center">No matching stories found.</p>
                ) : (
                  results.articles.map((a) => <ArticleCard key={a.id} article={a} />)
                )}
              </div>
            )}

            {tab === 'authors' && (
              <div className="grid sm:grid-cols-2 gap-4">
                {(results.authors || []).map((u) => (
                  <Link
                    key={u.id}
                    to={`/u/${u.username}`}
                    className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] hover:border-[#B84A2F] flex items-start gap-3.5 transition-colors"
                  >
                    <Avatar src={u.avatar_url} name={u.full_name} size="md" verified={Boolean(u.is_verified)} />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1A1816]">{u.full_name}</p>
                      <p className="text-xs text-[#8A837C]">@{u.username} · {u.followers_count} followers</p>
                      {u.bio && <p className="text-xs text-[#5C5752] mt-1.5 line-clamp-2">{u.bio}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {tab === 'publications' && (
              <div className="grid sm:grid-cols-2 gap-4">
                {(results.publications || []).map((p) => (
                  <Link
                    key={p.id}
                    to={`/pub/${p.slug}`}
                    className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] hover:border-[#B84A2F] space-y-2 transition-colors"
                  >
                    <p className="font-serif text-xl font-semibold text-[#1A1816]">{p.name}</p>
                    {p.tagline && <p className="text-sm text-[#5C5752] line-clamp-2">{p.tagline}</p>}
                    <p className="text-xs text-[#8A837C]">{p.articles_count} stories · {p.members_count} writers</p>
                  </Link>
                ))}
              </div>
            )}

            {tab === 'topics' && (
              <div className="flex flex-wrap gap-2.5">
                {(results.topics || []).map((t, i) => (
                  <Link
                    key={`${t.kind}-${t.id}-${i}`}
                    to={t.kind === 'category' ? `/topic/${t.slug}` : `/tag/${t.slug}`}
                    className="px-4 py-2 rounded-full bg-[#FFFFFF] border border-[#E6DFD5] hover:border-[#B84A2F] text-sm font-medium"
                  >
                    {t.kind === 'tag' ? `#${t.name}` : t.name}
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </EditorialShell>
  );
}
