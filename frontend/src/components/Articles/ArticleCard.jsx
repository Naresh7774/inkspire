import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Heart, Lock, MessageCircle, Share2 } from 'lucide-react';
import { Avatar } from '../Common/Avatar';
import { formatCompactNumber, formatDate } from '../../utils/format';
import { engagementApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function ArticleCard({ article, onBookmarkChange, featured = false }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [bookmarked, setBookmarked] = useState(Boolean(article.is_bookmarked));
  const [busyBookmark, setBusyBookmark] = useState(false);

  const toggleBookmark = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    if (busyBookmark) return;
    setBusyBookmark(true);
    try {
      if (bookmarked) {
        await engagementApi.unbookmark(article.id);
        setBookmarked(false);
        showToast('Removed from Reading List', 'info');
        onBookmarkChange?.(article.id, false);
      } else {
        await engagementApi.bookmark(article.id);
        setBookmarked(true);
        showToast('Saved to Reading List', 'success');
        onBookmarkChange?.(article.id, true);
      }
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not update bookmark', 'error');
    } finally {
      setBusyBookmark(false);
    }
  };

  const handleShare = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/story/${article.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Story link copied to clipboard', 'success');
    } catch {
      showToast(url, 'info');
    }
  };

  return (
    <article
      className={`group py-7 border-b border-[#E6DFD5] first:pt-2 ${
        featured ? 'bg-[#FFFFFF] p-6 sm:p-8 rounded-2xl border border-[#E6DFD5] shadow-sm' : ''
      }`}
    >
      {/* Author & Publication Header */}
      <div className="flex items-center gap-2 text-xs sm:text-sm text-[#5C5752] mb-3">
        <Link to={`/u/${article.author_username}`} className="flex items-center gap-2 hover:text-[#1A1816]">
          <Avatar
            src={article.author_avatar}
            name={article.author_name}
            size="xs"
            verified={Boolean(article.author_verified)}
          />
          <span className="font-medium text-[#1A1816]">{article.author_name}</span>
        </Link>
        {article.publication_name && (
          <>
            <span className="text-[#8A837C]">in</span>
            <Link
              to={`/pub/${article.publication_slug}`}
              className="font-medium text-[#1A1816] hover:text-[#B84A2F] transition-colors"
            >
              {article.publication_name}
            </Link>
          </>
        )}
        <span className="text-[#8A837C]">·</span>
        <time className="text-[#8A837C]">{formatDate(article.published_at || article.created_at)}</time>
        {article.visibility === 'members_only' && (
          <span className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2A5C45]/10 text-[#2A5C45] text-[11px] font-medium">
            <Lock className="w-3 h-3" /> Patron
          </span>
        )}
      </div>

      {/* Main Content Row */}
      <div className="flex items-start justify-between gap-5 sm:gap-8">
        <div className="flex-1 min-w-0">
          <Link to={`/story/${article.slug}`} className="block group-hover:opacity-90 transition-opacity">
            <h2
              className={`font-serif font-semibold text-[#1A1816] tracking-tight leading-snug group-hover:text-[#B84A2F] transition-colors ${
                featured ? 'text-2xl sm:text-3xl mb-2.5' : 'text-xl sm:text-2xl mb-1.5'
              }`}
            >
              {article.title}
            </h2>
            {(article.subtitle || article.excerpt) && (
              <p className="text-[#5C5752] text-sm sm:text-base line-clamp-2 leading-relaxed">
                {article.subtitle || article.excerpt}
              </p>
            )}
          </Link>

          {/* Footer Meta */}
          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#8A837C]">
              {article.category_name && (
                <Link
                  to={`/topic/${article.category_slug}`}
                  className="px-2.5 py-1 rounded-full bg-[#F2EDE6] hover:bg-[#E6DFD5] text-[#1A1816] font-medium transition-colors"
                >
                  {article.category_name}
                </Link>
              )}
              <span>{article.reading_time_minutes || 1} min read</span>
              <span className="inline-flex items-center gap-1" title="Claps">
                <Heart className="w-3.5 h-3.5 text-[#B84A2F]" />
                {formatCompactNumber(article.claps_count)}
              </span>
              <span className="inline-flex items-center gap-1" title="Responses">
                <MessageCircle className="w-3.5 h-3.5" />
                {formatCompactNumber(article.comments_count)}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleBookmark}
                className={`p-1.5 rounded-full transition-colors ${
                  bookmarked ? 'text-[#B84A2F] bg-[#B84A2F]/10' : 'text-[#8A837C] hover:text-[#1A1816] hover:bg-[#F2EDE6]'
                }`}
                aria-label={bookmarked ? 'Remove bookmark' : 'Save story'}
                title={bookmarked ? 'Saved in Reading List' : 'Save to Reading List'}
              >
                <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="p-1.5 rounded-full text-[#8A837C] hover:text-[#1A1816] hover:bg-[#F2EDE6] transition-colors"
                aria-label="Share story"
                title="Copy story link"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {article.cover_image_url && (
          <Link to={`/story/${article.slug}`} className="shrink-0 hidden xs:block sm:block">
            <img
              src={article.cover_image_url}
              alt={article.title}
              className={`rounded-xl object-cover border border-[#E6DFD5] bg-[#F2EDE6] ${
                featured ? 'w-28 h-24 sm:w-44 sm:h-32' : 'w-24 h-20 sm:w-36 sm:h-24'
              }`}
              loading="lazy"
            />
          </Link>
        )}
      </div>
    </article>
  );
}
