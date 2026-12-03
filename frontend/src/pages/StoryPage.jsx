import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bookmark,
  Edit3,
  Flag,
  Heart,
  Highlighter,
  Lock,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { Avatar } from '../components/Common/Avatar';
import { ArticleCard } from '../components/Articles/ArticleCard';
import { articleApi, engagementApi, userApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCompactNumber, formatDate, formatRelativeTime } from '../utils/format';

function applyHighlightsToHtml(html, highlights = []) {
  if (!html || !highlights.length) return html;
  let output = html;
  for (const h of highlights) {
    if (!h.selected_text || h.selected_text.length < 3) continue;
    const escaped = h.selected_text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      const regex = new RegExp(`(?![^<]*>)(${escaped})`);
      output = output.replace(
        regex,
        `<mark class="vellum-highlight" data-highlight-id="${h.id}" title="${(h.note || 'Highlighted passage').replace(/"/g, '&quot;')}">$1</mark>`
      );
    } catch {
      // ignore complex regex edge cases
    }
  }
  return output;
}

export function StoryPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  const [clapsTotal, setClapsTotal] = useState(0);
  const [myClaps, setMyClaps] = useState(0);
  const [clapBurst, setClapBurst] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [followingAuthor, setFollowingAuthor] = useState(false);

  const [highlights, setHighlights] = useState([]);
  const [selectionMenu, setSelectionMenu] = useState(null); // { text, top, left }
  const [highlightNote, setHighlightNote] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [showHighlightsDrawer, setShowHighlightsDrawer] = useState(false);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [replyOpenId, setReplyOpenId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');

  const proseRef = useRef(null);
  const lastReportedPct = useRef(0);

  const loadArticle = useCallback(async () => {
    setLoading(true);
    try {
      const data = await articleApi.bySlug(slug);
      setArticle(data);
      setClapsTotal(data.claps_count || 0);
      setMyClaps(data.my_claps || 0);
      setBookmarked(Boolean(data.is_bookmarked));
      setFollowingAuthor(Boolean(data.is_following_author));
      setHighlights(data.highlights || []);
      const loadedComments = await engagementApi.comments(data.id);
      setComments(loadedComments || []);
    } catch (err) {
      showToast(err.friendlyMessage || 'Story not found', 'error');
      navigate('/');
    } finally {
      setLoading(false);
    }
  }, [slug, navigate, showToast]);

  useEffect(() => {
    loadArticle();
    window.scrollTo(0, 0);
  }, [loadArticle]);

  // Reading Progress Tracker
  useEffect(() => {
    if (!article) return;
    const onScroll = () => {
      const el = proseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight;
      const scrolled = Math.max(0, window.innerHeight * 0.45 - rect.top);
      const pct = Math.min(100, Math.max(0, Math.round((scrolled / Math.max(total, 1)) * 100)));
      setProgress(pct);

      if (user && pct - lastReportedPct.current >= 15) {
        lastReportedPct.current = pct;
        engagementApi.updateProgress(article.id, pct).catch(() => {});
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [article, user]);

  const renderedHtml = useMemo(
    () => applyHighlightsToHtml(article?.content_html || '', highlights),
    [article?.content_html, highlights]
  );

  const handleClap = async () => {
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    if (myClaps >= 50) {
      showToast('You have reached the 50-clap maximum for this story!', 'info');
      return;
    }
    setClapBurst(true);
    setTimeout(() => setClapBurst(false), 650);

    try {
      const res = await engagementApi.clap(article.id, 1);
      setClapsTotal(res.claps_count);
      setMyClaps(res.my_claps);
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not record clap', 'error');
    }
  };

  const handleBookmark = async () => {
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    try {
      if (bookmarked) {
        await engagementApi.unbookmark(article.id);
        setBookmarked(false);
        showToast('Removed from Reading List', 'info');
      } else {
        await engagementApi.bookmark(article.id);
        setBookmarked(true);
        showToast('Saved to Reading List', 'success');
      }
    } catch (err) {
      showToast(err.friendlyMessage || 'Bookmark update failed', 'error');
    }
  };

  const handleFollowAuthor = async () => {
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    try {
      if (followingAuthor) {
        await userApi.unfollow(article.author_id);
        setFollowingAuthor(false);
      } else {
        await userApi.follow(article.author_id);
        setFollowingAuthor(true);
        showToast(`Following ${article.author_name}`, 'success');
      }
    } catch (err) {
      showToast(err.friendlyMessage || 'Follow failed', 'error');
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Story URL copied to clipboard', 'success');
    } catch {
      showToast(url, 'info');
    }
  };

  // Text selection handler for Highlight + Note
  const handleMouseUp = () => {
    if (!user || !proseRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      if (!showNoteInput) setSelectionMenu(null);
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 4 || !proseRef.current.contains(sel.anchorNode)) {
      return;
    }
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    setSelectionMenu({
      text,
      top: rect.top + window.scrollY - 52,
      left: Math.min(window.innerWidth - 240, Math.max(16, rect.left + rect.width / 2 - 90)),
    });
    setShowNoteInput(false);
    setHighlightNote('');
  };

  const saveHighlight = async (withNote = false) => {
    if (!selectionMenu) return;
    try {
      const created = await engagementApi.addHighlight(article.id, {
        selected_text: selectionMenu.text,
        note: withNote ? highlightNote : null,
        is_public: true,
      });
      setHighlights((prev) => [created, ...prev]);
      setSelectionMenu(null);
      setShowNoteInput(false);
      setHighlightNote('');
      window.getSelection()?.removeAllRanges();
      showToast(withNote ? 'Highlight & margin note saved' : 'Passage highlighted', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not save highlight', 'error');
    }
  };

  const handleDeleteHighlight = async (id) => {
    try {
      await engagementApi.deleteHighlight(id);
      setHighlights((prev) => prev.filter((h) => h.id !== id));
      showToast('Highlight removed', 'info');
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not remove highlight', 'error');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      const created = await engagementApi.addComment(article.id, { content: commentText.trim() });
      setComments((prev) => [created, ...prev]);
      setCommentText('');
      setArticle((prev) => ({ ...prev, comments_count: (prev.comments_count || 0) + 1 }));
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not post response', 'error');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await engagementApi.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setArticle((prev) => ({ ...prev, comments_count: Math.max(0, (prev.comments_count || 1) - 1) }));
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not delete response', 'error');
    }
  };

  const handleAddReply = async (commentId) => {
    if (!replyText.trim()) return;
    try {
      const reply = await engagementApi.addReply(commentId, replyText.trim());
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, replies: [...(c.replies || []), reply] } : c))
      );
      setReplyText('');
      setReplyOpenId(null);
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not post reply', 'error');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    try {
      await engagementApi.report({
        target_type: 'article',
        target_id: article.id,
        reason: reportReason,
        details: reportDetails,
      });
      setShowReportModal(false);
      setReportDetails('');
      showToast('Report submitted to Inkspire moderators. Thank you.', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not submit report', 'error');
    }
  };

  if (loading || !article) {
    return (
      <EditorialShell>
        <div className="max-w-3xl mx-auto px-6 py-16 animate-pulse space-y-6">
          <div className="h-10 w-3/4 bg-[#EAE3D9] rounded" />
          <div className="h-6 w-1/2 bg-[#F2EDE6] rounded" />
          <div className="h-72 w-full bg-[#EAE3D9] rounded-2xl" />
        </div>
      </EditorialShell>
    );
  }

  const isAuthor = user && Number(user.id) === Number(article.author_id);

  return (
    <EditorialShell>
      {/* Top Reading Progress Indicator */}
      <div className="fixed top-16 left-0 right-0 h-[3px] bg-transparent z-30 pointer-events-none">
        <div
          className="h-full bg-[#B84A2F] transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Floating Text Selection Highlight Popover */}
      {selectionMenu && (
        <div
          style={{ top: selectionMenu.top, left: selectionMenu.left }}
          className="absolute z-40 bg-[#1A1816] text-[#FAF8F5] rounded-xl shadow-xl p-2 flex flex-col gap-2"
        >
          {!showNoteInput ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => saveHighlight(false)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/10 text-xs font-medium"
              >
                <Highlighter className="w-3.5 h-3.5 text-[#FDF0C4]" /> Highlight
              </button>
              <button
                type="button"
                onClick={() => setShowNoteInput(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/10 text-xs font-medium"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#FDF0C4]" /> Add Note
              </button>
              <button
                type="button"
                onClick={() => setSelectionMenu(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-[#8A837C]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 w-72">
              <input
                type="text"
                value={highlightNote}
                onChange={(e) => setHighlightNote(e.target.value)}
                placeholder="Write a margin note…"
                className="flex-1 bg-white/10 text-[#FAF8F5] placeholder-[#B7B0A8] text-xs px-2.5 py-1.5 rounded-lg outline-none"
                autoFocus
              />
              <button
                type="button"
                onClick={() => saveHighlight(true)}
                className="px-2.5 py-1.5 rounded-lg bg-[#B84A2F] text-xs font-semibold"
              >
                Save
              </button>
            </div>
          )}
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-16 relative">
        <div className="grid lg:grid-cols-12 gap-8">
          {/* Sticky Left Engagement Rail (Desktop) */}
          <aside className="hidden lg:block lg:col-span-2">
            <div className="sticky top-28 flex flex-col items-center gap-5">
              <div className="relative flex flex-col items-center">
                {clapBurst && (
                  <span className="animate-clap-float absolute -top-6 text-xs font-bold text-[#B84A2F]">
                    +1
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleClap}
                  className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all ${
                    myClaps > 0
                      ? 'border-[#B84A2F] bg-[#B84A2F]/10 text-[#B84A2F]'
                      : 'border-[#E6DFD5] bg-[#FFFFFF] text-[#5C5752] hover:border-[#1A1816] hover:text-[#1A1816]'
                  }`}
                  title={myClaps > 0 ? `${myClaps}/50 claps given` : 'Clap for this story'}
                >
                  <Heart className={`w-5 h-5 ${myClaps > 0 ? 'fill-current' : ''}`} />
                </button>
                <span className="text-xs font-medium text-[#5C5752] mt-1">
                  {formatCompactNumber(clapsTotal)}
                </span>
              </div>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setShowComments(true)}
                  className="w-11 h-11 rounded-full border border-[#E6DFD5] bg-[#FFFFFF] text-[#5C5752] hover:border-[#1A1816] hover:text-[#1A1816] flex items-center justify-center transition-colors"
                  title="Responses"
                >
                  <MessageCircle className="w-5 h-5" />
                </button>
                <span className="text-xs font-medium text-[#5C5752] mt-1">
                  {formatCompactNumber(article.comments_count)}
                </span>
              </div>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setShowHighlightsDrawer(true)}
                  className="w-11 h-11 rounded-full border border-[#E6DFD5] bg-[#FFFFFF] text-[#5C5752] hover:border-[#1A1816] hover:text-[#1A1816] flex items-center justify-center transition-colors"
                  title="Highlights & Notes"
                >
                  <Highlighter className="w-5 h-5" />
                </button>
                <span className="text-xs font-medium text-[#5C5752] mt-1">{highlights.length}</span>
              </div>

              <button
                type="button"
                onClick={handleBookmark}
                className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors ${
                  bookmarked
                    ? 'border-[#B84A2F] bg-[#B84A2F]/10 text-[#B84A2F]'
                    : 'border-[#E6DFD5] bg-[#FFFFFF] text-[#5C5752] hover:border-[#1A1816]'
                }`}
                title="Save to Reading List"
              >
                <Bookmark className={`w-5 h-5 ${bookmarked ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="w-11 h-11 rounded-full border border-[#E6DFD5] bg-[#FFFFFF] text-[#5C5752] hover:border-[#1A1816] flex items-center justify-center transition-colors"
                title="Share link"
              >
                <Share2 className="w-5 h-5" />
              </button>
            </div>
          </aside>

          {/* Main Article Column */}
          <article className="lg:col-span-8 max-w-3xl">
            {/* Publication Attribution */}
            {article.publication_name && (
              <Link
                to={`/pub/${article.publication_slug}`}
                className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#F2EDE6] hover:bg-[#E6DFD5] text-xs font-medium text-[#1A1816] mb-5 transition-colors"
              >
                {article.publication_logo && (
                  <img src={article.publication_logo} alt="" className="w-4 h-4 rounded-full object-cover" />
                )}
                <span>Published in <strong>{article.publication_name}</strong></span>
              </Link>
            )}

            {article.visibility === 'members_only' && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2A5C45]/10 text-[#2A5C45] text-xs font-semibold mb-4 ml-2">
                <Lock className="w-3.5 h-3.5" /> Patron-Only Essay
              </div>
            )}

            <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1A1816] tracking-tight leading-[1.12] mb-4">
              {article.title}
            </h1>

            {article.subtitle && (
              <p className="font-serif text-xl sm:text-2xl text-[#5C5752] leading-snug mb-7">
                {article.subtitle}
              </p>
            )}

            {/* Author Byline */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-5 border-y border-[#E6DFD5] mb-8">
              <div className="flex items-center gap-3">
                <Link to={`/u/${article.author_username}`}>
                  <Avatar
                    src={article.author_avatar}
                    name={article.author_name}
                    size="md"
                    verified={article.author_verified}
                  />
                </Link>
                <div>
                  <div className="flex items-center gap-2.5">
                    <Link to={`/u/${article.author_username}`} className="font-semibold text-sm text-[#1A1816] hover:text-[#B84A2F]">
                      {article.author_name}
                    </Link>
                    {!isAuthor && (
                      <button
                        type="button"
                        onClick={handleFollowAuthor}
                        className={`text-xs font-semibold px-3 py-0.5 rounded-full border transition-colors ${
                          followingAuthor
                            ? 'bg-[#1A1816] text-[#FAF8F5] border-[#1A1816]'
                            : 'border-[#2A5C45] text-[#2A5C45] hover:bg-[#2A5C45] hover:text-[#FFFFFF]'
                        }`}
                      >
                        {followingAuthor ? 'Following' : 'Follow'}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#8A837C] mt-0.5">
                    {article.reading_time_minutes} min read · {formatDate(article.published_at || article.created_at, true)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isAuthor && (
                  <Link
                    to={`/edit/${article.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E6DFD5] bg-[#FFFFFF] text-xs font-medium hover:bg-[#F2EDE6]"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit story
                  </Link>
                )}
                {user && !isAuthor && (
                  <button
                    type="button"
                    onClick={() => setShowReportModal(true)}
                    className="p-2 rounded-full text-[#8A837C] hover:text-[#B84A2F] hover:bg-[#F2EDE6]"
                    title="Report story"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Cover Image */}
            {article.cover_image_url && (
              <figure className="mb-10">
                <img
                  src={article.cover_image_url}
                  alt={article.title}
                  className="w-full max-h-[520px] object-cover rounded-2xl border border-[#E6DFD5]"
                />
              </figure>
            )}

            {/* Article Prose */}
            <div
              ref={proseRef}
              onMouseUp={handleMouseUp}
              className="vellum-prose relative"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />

            {/* Patron Paywall Gate */}
            {article.is_locked && (
              <div className="mt-8 p-8 rounded-2xl bg-gradient-to-b from-[#FFFFFF] to-[#F5EFE6] border border-[#E6DFD5] text-center space-y-4 shadow-sm">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2A5C45]/10 text-[#2A5C45] text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" /> Patron-Only Story
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1816]">
                  Continue reading with Inkspire Patronage
                </h3>
                <p className="text-sm text-[#5C5752] max-w-md mx-auto">
                  Become an Inkspire Patron to read the rest of this essay and unlock every member-exclusive deep dive on the platform.
                </p>
                <div className="pt-2">
                  <Link
                    to="/membership"
                    className="inline-block px-6 py-3 rounded-full bg-[#2A5C45] hover:bg-[#1E4533] text-[#FAF8F5] text-sm font-semibold transition-colors"
                  >
                    Upgrade to Patron
                  </Link>
                </div>
              </div>
            )}

            {/* Tags */}
            {article.tags?.length > 0 && (
              <div className="mt-10 flex flex-wrap gap-2">
                {article.tags.map((t) => (
                  <Link
                    key={t.id}
                    to={`/tag/${t.slug}`}
                    className="px-3.5 py-1.5 rounded-full bg-[#F2EDE6] hover:bg-[#E6DFD5] text-xs font-medium text-[#1A1816] transition-colors"
                  >
                    {t.name}
                  </Link>
                ))}
              </div>
            )}

            {/* Mobile Engagement Bar */}
            <div className="mt-10 py-4 border-y border-[#E6DFD5] flex items-center justify-between lg:hidden">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleClap}
                  className={`inline-flex items-center gap-1.5 text-sm font-medium ${
                    myClaps > 0 ? 'text-[#B84A2F]' : 'text-[#5C5752]'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${myClaps > 0 ? 'fill-current' : ''}`} />
                  {formatCompactNumber(clapsTotal)}
                </button>
                <button
                  type="button"
                  onClick={() => setShowComments(true)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5752]"
                >
                  <MessageCircle className="w-5 h-5" />
                  {formatCompactNumber(article.comments_count)}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setShowHighlightsDrawer(true)} className="p-2 text-[#5C5752]">
                  <Highlighter className="w-5 h-5" />
                </button>
                <button type="button" onClick={handleBookmark} className={`p-2 ${bookmarked ? 'text-[#B84A2F]' : 'text-[#5C5752]'}`}>
                  <Bookmark className={`w-5 h-5 ${bookmarked ? 'fill-current' : ''}`} />
                </button>
                <button type="button" onClick={handleShare} className="p-2 text-[#5C5752]">
                  <Share2 className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Author Card */}
            <div className="mt-12 p-6 sm:p-8 rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] flex flex-col sm:flex-row items-start justify-between gap-5">
              <div className="flex items-start gap-4">
                <Link to={`/u/${article.author_username}`}>
                  <Avatar
                    src={article.author_avatar}
                    name={article.author_name}
                    size="lg"
                    verified={article.author_verified}
                  />
                </Link>
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-wider text-[#8A837C] font-semibold">Written by</p>
                  <Link to={`/u/${article.author_username}`} className="font-serif text-2xl font-semibold text-[#1A1816] hover:text-[#B84A2F]">
                    {article.author_name}
                  </Link>
                  <p className="text-xs text-[#8A837C]">{formatCompactNumber(article.author_followers_count)} Followers</p>
                  {article.author_bio && <p className="text-sm text-[#5C5752] pt-1 max-w-lg">{article.author_bio}</p>}
                </div>
              </div>
              {!isAuthor && (
                <button
                  type="button"
                  onClick={handleFollowAuthor}
                  className={`shrink-0 px-5 py-2 rounded-full text-sm font-medium border transition-colors ${
                    followingAuthor
                      ? 'bg-[#1A1816] text-[#FAF8F5] border-[#1A1816]'
                      : 'bg-[#2A5C45] text-[#FAF8F5] border-[#2A5C45] hover:bg-[#1E4533]'
                  }`}
                >
                  {followingAuthor ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            {/* Related Stories */}
            {article.related_articles?.length > 0 && (
              <section className="mt-14">
                <h3 className="font-serif text-2xl font-semibold mb-4">More from Inkspire</h3>
                <div className="divide-y divide-[#E6DFD5]">
                  {article.related_articles.map((rel) => (
                    <ArticleCard key={rel.id} article={rel} />
                  ))}
                </div>
              </section>
            )}
          </article>
        </div>
      </div>

      {/* Comments & Responses Slide-over Drawer */}
      {showComments && (
        <div className="fixed inset-0 z-50 bg-[#1A1816]/40 flex justify-end">
          <div className="w-full max-w-md bg-[#FAF8F5] h-full flex flex-col shadow-2xl">
            <div className="px-6 py-4 bg-[#FFFFFF] border-b border-[#E6DFD5] flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">
                Responses ({article.comments_count || comments.length})
              </h3>
              <button type="button" onClick={() => setShowComments(false)} className="p-1.5 rounded-full hover:bg-[#F2EDE6]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 border-b border-[#E6DFD5] bg-[#FFFFFF]">
              <form onSubmit={handleAddComment} className="space-y-3">
                <textarea
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={user ? 'Share a thoughtful response…' : 'Sign in to join the conversation…'}
                  className="w-full p-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm outline-none focus:border-[#B84A2F] resize-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingComment || !commentText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#2A5C45] text-[#FAF8F5] text-xs font-semibold disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" /> Respond
                  </button>
                </div>
              </form>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {comments.length === 0 ? (
                <p className="text-sm text-[#8A837C] text-center py-8">
                  No responses yet. Start the margin conversation.
                </p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/u/${c.username}`} className="flex items-center gap-2.5">
                        <Avatar src={c.avatar_url} name={c.full_name} size="sm" verified={Boolean(c.is_verified)} />
                        <div>
                          <p className="text-xs font-semibold text-[#1A1816]">{c.full_name}</p>
                          <p className="text-[11px] text-[#8A837C]">{formatRelativeTime(c.created_at)}</p>
                        </div>
                      </Link>
                      {user && (Number(user.id) === Number(c.user_id) || user.role === 'admin') && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(c.id)}
                          className="text-[#8A837C] hover:text-[#B84A2F] p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-[#1A1816] leading-relaxed whitespace-pre-wrap">{c.content}</p>

                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setReplyOpenId(replyOpenId === c.id ? null : c.id)}
                        className="text-[#5C5752] hover:text-[#B84A2F] font-medium"
                      >
                        Reply
                      </button>
                    </div>

                    {replyOpenId === c.id && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write a reply…"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#E6DFD5] text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddReply(c.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#1A1816] text-[#FAF8F5] text-xs font-medium"
                        >
                          Post
                        </button>
                      </div>
                    )}

                    {c.replies?.length > 0 && (
                      <div className="pl-4 border-l-2 border-[#E6DFD5] space-y-2.5 pt-1">
                        {c.replies.map((r) => (
                          <div key={r.id} className="text-xs space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[#1A1816]">{r.full_name}</span>
                              <span className="text-[#8A837C]">· {formatRelativeTime(r.created_at)}</span>
                            </div>
                            <p className="text-[#46413D]">{r.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Highlights & Notes Drawer */}
      {showHighlightsDrawer && (
        <div className="fixed inset-0 z-50 bg-[#1A1816]/40 flex justify-end">
          <div className="w-full max-w-md bg-[#FAF8F5] h-full flex flex-col shadow-2xl">
            <div className="px-6 py-4 bg-[#FFFFFF] border-b border-[#E6DFD5] flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">Highlights & Notes ({highlights.length})</h3>
              <button type="button" onClick={() => setShowHighlightsDrawer(false)} className="p-1.5 rounded-full hover:bg-[#F2EDE6]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {highlights.length === 0 ? (
                <p className="text-sm text-[#8A837C] text-center py-8">
                  Select any sentence in the story to highlight it or attach a margin note.
                </p>
              ) : (
                highlights.map((h) => (
                  <div key={h.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#8A837C]">
                      <span className="font-medium text-[#1A1816]">{h.full_name}</span>
                      {user && Number(user.id) === Number(h.user_id) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteHighlight(h.id)}
                          className="text-[#8A837C] hover:text-[#B84A2F]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <blockquote className="bg-[#FDF0C4]/70 border-l-2 border-[#E5B94C] px-3 py-2 text-sm font-serif italic text-[#1A1816] rounded-r">
                      “{h.selected_text}”
                    </blockquote>
                    {h.note && <p className="text-xs text-[#5C5752] pt-1">Note: {h.note}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-[#1A1816]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">Report Story</h3>
              <button type="button" onClick={() => setShowReportModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Reason</label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6DFD5] text-sm"
              >
                <option value="spam">Spam or promotional abuse</option>
                <option value="plagiarism">Plagiarism / Copyright</option>
                <option value="harassment">Harassment</option>
                <option value="misinformation">Harmful misinformation</option>
                <option value="hate_speech">Hate speech</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Details</label>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Provide additional context for moderators…"
                className="w-full px-3 py-2 rounded-xl border border-[#E6DFD5] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowReportModal(false)} className="px-4 py-2 text-sm text-[#5C5752]">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-full bg-[#B84A2F] text-[#FAF8F5] text-sm font-medium">
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </EditorialShell>
  );
}
