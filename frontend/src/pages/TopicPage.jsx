import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { ArticleCard } from '../components/Articles/ArticleCard';
import { articleApi } from '../api/services';

export function TopicPage({ mode = 'topic' }) {
  const { slug } = useParams();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('latest');

  useEffect(() => {
    setLoading(true);
    const params = {
      tab: sort === 'trending' ? 'trending' : 'latest',
      ...(mode === 'topic' ? { category: slug } : { tag: slug }),
      limit: 20,
    };
    articleApi
      .feed(params)
      .then((res) => setArticles(res.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [slug, mode, sort]);

  const title = slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return (
    <EditorialShell>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="border-b border-[#E6DFD5] pb-6 mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B84A2F] mb-1">
              {mode === 'topic' ? 'Topic' : 'Tag'}
            </p>
            <h1 className="font-serif text-4xl font-semibold">{title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSort('latest')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium ${
                sort === 'latest' ? 'bg-[#1A1816] text-[#FAF8F5]' : 'bg-[#F2EDE6] text-[#5C5752]'
              }`}
            >
              Latest
            </button>
            <button
              type="button"
              onClick={() => setSort('trending')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium ${
                sort === 'trending' ? 'bg-[#1A1816] text-[#FAF8F5]' : 'bg-[#F2EDE6] text-[#5C5752]'
              }`}
            >
              Trending
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-[#8A837C]">Loading stories…</p>
        ) : articles.length === 0 ? (
          <p className="text-sm text-[#5C5752] py-12 text-center bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl">
            No stories published under {title} yet.
          </p>
        ) : (
          articles.map((a) => <ArticleCard key={a.id} article={a} />)
        )}
      </div>
    </EditorialShell>
  );
}
