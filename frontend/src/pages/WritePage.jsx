import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CalendarClock,
  Check,
  Clock,
  Eye,
  History,
  Image as ImageIcon,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { InkspireLogo } from '../components/Brand/InkspireLogo';
import { TiptapEditor } from '../components/Editor/TiptapEditor';
import { articleApi, publicationApi, uploadApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatRelativeTime } from '../utils/format';

export function WritePage() {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [articleId, setArticleId] = useState(routeId ? Number(routeId) : null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [slug, setSlug] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [contentJson, setContentJson] = useState(null);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [publicationId, setPublicationId] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [status, setStatus] = useState('draft');
  const [scheduledAt, setScheduledAt] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');

  const [stats, setStats] = useState({ words: 0, readingTime: 1 });
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [loadingDraft, setLoadingDraft] = useState(Boolean(routeId));

  const [categories, setCategories] = useState([]);
  const [myPublications, setMyPublications] = useState([]);
  const [versions, setVersions] = useState([]);

  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const coverInputRef = useRef(null);
  const dirtyRef = useRef(false);

  useEffect(() => {
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    Promise.all([articleApi.categories(), publicationApi.my()])
      .then(([cats, pubs]) => {
        setCategories(cats || []);
        setMyPublications((pubs || []).filter((p) => p.membership_status === 'active'));
      })
      .catch(() => {});
  }, [user, navigate]);

  useEffect(() => {
    if (!routeId) return;
    setLoadingDraft(true);
    articleApi
      .getForEdit(routeId)
      .then((a) => {
        setArticleId(a.id);
        setTitle(a.title === 'Untitled Story' ? '' : a.title);
        setSubtitle(a.subtitle || '');
        setSlug(a.slug || '');
        setContentHtml(a.content_html || '');
        setContentJson(a.content_json || null);
        setCoverImageUrl(a.cover_image_url || '');
        setCategoryId(a.category_id ? String(a.category_id) : '');
        setPublicationId(a.publication_id ? String(a.publication_id) : '');
        setVisibility(a.visibility || 'public');
        setStatus(a.status || 'draft');
        if (a.scheduled_at) {
          const dt = new Date(a.scheduled_at);
          setScheduledAt(dt.toISOString().slice(0, 16));
        }
        setTags((a.tags || []).map((t) => t.name));
        setStats({ words: 0, readingTime: a.reading_time_minutes || 1 });
        dirtyRef.current = false;
      })
      .catch((err) => {
        showToast(err.friendlyMessage || 'Could not load draft', 'error');
        navigate('/dashboard');
      })
      .finally(() => setLoadingDraft(false));
  }, [routeId, navigate, showToast]);

  const buildPayload = useCallback(
    (overrides = {}) => ({
      title: title.trim() || 'Untitled Story',
      subtitle: subtitle.trim() || null,
      slug: slug.trim() || undefined,
      content_html: contentHtml || '<p></p>',
      content_json: contentJson,
      cover_image_url: coverImageUrl.trim() || null,
      category_id: categoryId ? Number(categoryId) : null,
      publication_id: publicationId ? Number(publicationId) : null,
      visibility,
      tags,
      ...overrides,
    }),
    [title, subtitle, slug, contentHtml, contentJson, coverImageUrl, categoryId, publicationId, visibility, tags]
  );

  const performSave = useCallback(
    async (isAutosave = true, extra = {}) => {
      if (!title.trim() && (!contentHtml || contentHtml === '<p></p>')) return null;
      setSaveState('saving');
      try {
        let saved;
        if (!articleId) {
          saved = await articleApi.create(buildPayload({ status: 'draft', ...extra }));
          setArticleId(saved.id);
          setSlug(saved.slug);
          window.history.replaceState(null, '', `/edit/${saved.id}`);
        } else {
          saved = await articleApi.update(articleId, buildPayload({ autosave: isAutosave, ...extra }));
          setSlug(saved.slug);
        }
        setSaveState('saved');
        setLastSavedAt(new Date());
        dirtyRef.current = false;
        return saved;
      } catch {
        setSaveState('error');
        return null;
      }
    },
    [articleId, buildPayload, contentHtml, title]
  );

  // Debounced autosave when content/title/subtitle changes
  useEffect(() => {
    if (loadingDraft || !dirtyRef.current) return;
    const timer = setTimeout(() => {
      performSave(true);
    }, 2200);
    return () => clearTimeout(timer);
  }, [title, subtitle, contentHtml, loadingDraft, performSave]);

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadApi.image(file, 'vellum/covers');
      setCoverImageUrl(uploaded.url);
      dirtyRef.current = true;
      showToast('Cover image uploaded', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Cover upload failed', 'error');
    }
  };

  const addTag = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const val = tagInput.trim().replace(/,/g, '');
      if (val && !tags.includes(val) && tags.length < 5) {
        setTags((prev) => [...prev, val]);
        setTagInput('');
      }
    }
  };

  const openVersionDrawer = async () => {
    if (!articleId) {
      showToast('Save your draft first to view version history.', 'info');
      return;
    }
    try {
      const list = await articleApi.versions(articleId);
      setVersions(list);
      setShowVersions(true);
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not load versions', 'error');
    }
  };

  const handleRestoreVersion = async (versionId) => {
    try {
      const restored = await articleApi.restoreVersion(articleId, versionId);
      setTitle(restored.title);
      setSubtitle(restored.subtitle || '');
      setContentHtml(restored.content_html);
      setShowVersions(false);
      showToast('Version restored into editor', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Failed to restore version', 'error');
    }
  };

  const handlePublishOrSchedule = async (mode = 'published') => {
    if (!title.trim()) {
      showToast('Please add a headline before publishing.', 'error');
      return;
    }
    setPublishing(true);
    try {
      const payload = buildPayload({
        status: mode,
        save_version: true,
        ...(mode === 'scheduled' ? { scheduled_at: new Date(scheduledAt).toISOString() } : {}),
      });
      const saved = articleId
        ? await articleApi.update(articleId, payload)
        : await articleApi.create(payload);

      setArticleId(saved.id);
      setStatus(saved.status);
      setShowPublishModal(false);

      if (mode === 'scheduled') {
        showToast('Story scheduled for publishing!', 'success');
        navigate('/dashboard');
      } else {
        showToast('Story published to Inkspire!', 'success');
        navigate(`/story/${saved.slug}`);
      }
    } catch (err) {
      showToast(err.friendlyMessage || 'Failed to publish story', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleSubmitToPublication = async () => {
    const selectedPub = myPublications.find((p) => String(p.id) === String(publicationId));
    if (!selectedPub) return;
    setPublishing(true);
    try {
      const saved = await performSave(false, { save_version: true });
      const targetId = saved?.id || articleId;
      if (!targetId) throw new Error('Please write your story before submitting.');
      await publicationApi.submitArticle(selectedPub.slug, targetId);
      showToast(`Submitted to "${selectedPub.name}" for editorial review!`, 'success');
      setShowPublishModal(false);
      navigate(`/pub/${selectedPub.slug}`);
    } catch (err) {
      showToast(err.friendlyMessage || err.message || 'Submission failed', 'error');
    } finally {
      setPublishing(false);
    }
  };

  if (loadingDraft) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-[#5C5752]">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading your writing desk…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1A1816]">
      {/* Minimal Distraction-Free Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E6DFD5]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/">
              <InkspireLogo size="sm" />
            </Link>
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#8A837C]">
              <span className="px-2 py-0.5 rounded-full bg-[#F2EDE6] text-[#1A1816] font-medium capitalize">
                {status}
              </span>
              {saveState === 'saving' && (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> Saving…
                </span>
              )}
              {saveState === 'saved' && lastSavedAt && (
                <span className="inline-flex items-center gap-1 text-[#2A5C45]">
                  <Check className="w-3 h-3" /> Saved {formatRelativeTime(lastSavedAt)}
                </span>
              )}
              {saveState === 'error' && <span className="text-[#B84A2F]">Autosave paused</span>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:inline text-xs font-mono text-[#8A837C] mr-2">
              {stats.readingTime} min read
            </span>

            <button
              type="button"
              onClick={() => performSave(false, { save_version: true })}
              className="px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium text-[#5C5752] hover:bg-[#F2EDE6] transition-colors"
            >
              Save draft
            </button>

            <button
              type="button"
              onClick={openVersionDrawer}
              className="p-2 rounded-full text-[#5C5752] hover:bg-[#F2EDE6] transition-colors"
              title="Version History"
            >
              <History className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E6DFD5] bg-[#FFFFFF] hover:bg-[#F2EDE6] text-xs sm:text-sm font-medium transition-colors"
            >
              <Eye className="w-4 h-4" />
              <span className="hidden sm:inline">Preview</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPublishModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#2A5C45] hover:bg-[#1E4533] text-[#FAF8F5] text-xs sm:text-sm font-medium transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{status === 'published' ? 'Update' : 'Publish'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Writing Canvas */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {/* Cover Image Block */}
        <div>
          {coverImageUrl ? (
            <div className="relative group rounded-2xl overflow-hidden border border-[#E6DFD5]">
              <img src={coverImageUrl} alt="Story cover" className="w-full max-h-80 object-cover" />
              <button
                type="button"
                onClick={() => {
                  setCoverImageUrl('');
                  dirtyRef.current = true;
                }}
                className="absolute top-3 right-3 p-2 rounded-full bg-[#1A1816]/80 text-[#FAF8F5] hover:bg-[#B84A2F] transition-colors"
                title="Remove cover image"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-dashed border-[#D5CCC0] text-xs font-medium text-[#5C5752] hover:border-[#B84A2F] hover:text-[#1A1816] transition-colors"
              >
                <ImageIcon className="w-4 h-4" /> Add cover image
              </button>
              <input
                type="url"
                value={coverImageUrl}
                onChange={(e) => {
                  setCoverImageUrl(e.target.value);
                  dirtyRef.current = true;
                }}
                placeholder="…or paste cover image URL"
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-full bg-transparent border border-transparent focus:border-[#E6DFD5] focus:bg-[#FFFFFF] text-xs text-[#5C5752] outline-none"
              />
            </div>
          )}
          <input
            ref={coverInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleCoverUpload}
            className="hidden"
          />
        </div>

        {/* Title & Subtitle */}
        <div className="space-y-3">
          <textarea
            rows={1}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              dirtyRef.current = true;
              e.target.style.height = 'auto';
              e.target.style.height = `${e.target.scrollHeight}px`;
            }}
            placeholder="Headline…"
            className="w-full bg-transparent font-serif text-4xl sm:text-5xl font-semibold text-[#1A1816] placeholder-[#B7B0A8] leading-tight resize-none outline-none"
          />
          <input
            type="text"
            value={subtitle}
            onChange={(e) => {
              setSubtitle(e.target.value);
              dirtyRef.current = true;
            }}
            placeholder="Add a compelling subtitle (optional)…"
            className="w-full bg-transparent font-serif text-xl text-[#5C5752] placeholder-[#B7B0A8] outline-none"
          />
        </div>

        {/* Tiptap Rich Text Editor */}
        <TiptapEditor
          contentHtml={contentHtml}
          onChange={(html, json) => {
            setContentHtml(html);
            setContentJson(json);
            dirtyRef.current = true;
          }}
          onStatsChange={setStats}
        />
      </main>

      {/* Publish & Distribution Settings Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 bg-[#1A1816]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold">Story Publishing Settings</h3>
              <button type="button" onClick={() => setShowPublishModal(false)} className="p-1.5 rounded-full hover:bg-[#F2EDE6]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm outline-none"
                >
                  <option value="">Select a topic…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                  Visibility
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm outline-none"
                >
                  <option value="public">Public (Everyone on Inkspire)</option>
                  <option value="members_only">Patron-Only (Members gated)</option>
                  <option value="unlisted">Unlisted (Link only)</option>
                </select>
              </div>
            </div>

            {/* Custom Slug */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                Custom Story URL Slug
              </label>
              <div className="flex items-center rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] px-3.5 py-2 text-sm">
                <span className="text-[#8A837C] font-mono text-xs mr-1">/story/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                  placeholder="auto-generated-from-title"
                  className="flex-1 bg-transparent outline-none font-mono text-xs"
                />
              </div>
            </div>

            {/* Tags */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752] mb-1.5">
                Tags (up to 5 — press Enter)
              </label>
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5]">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFFFF] border border-[#E6DFD5] text-xs font-medium"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                      className="text-[#8A837C] hover:text-[#B84A2F]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {tags.length < 5 && (
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={addTag}
                    placeholder="Add a tag…"
                    className="flex-1 min-w-[120px] bg-transparent outline-none text-sm"
                  />
                )}
              </div>
            </div>

            {/* Publication Selection */}
            {myPublications.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5752]">
                  Publication (Optional)
                </label>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={publicationId}
                    onChange={(e) => setPublicationId(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E6DFD5] bg-[#FFFFFF] text-sm outline-none"
                  >
                    <option value="">Publish under personal profile</option>
                    {myPublications.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.role})
                      </option>
                    ))}
                  </select>
                  {publicationId && (
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={handleSubmitToPublication}
                      className="px-4 py-2 rounded-xl bg-[#1A1816] text-[#FAF8F5] text-xs font-medium hover:bg-[#B84A2F] transition-colors"
                    >
                      Submit for Review
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Schedule Option */}
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5C5752]">
                <CalendarClock className="w-4 h-4 text-[#B84A2F]" /> Schedule Publishing (Optional)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#E6DFD5] bg-[#FFFFFF] text-sm outline-none"
                />
                {scheduledAt && (
                  <button
                    type="button"
                    disabled={publishing}
                    onClick={() => handlePublishOrSchedule('scheduled')}
                    className="px-4 py-2 rounded-full border border-[#B84A2F] text-[#B84A2F] hover:bg-[#B84A2F] hover:text-[#FFFFFF] text-xs font-semibold transition-colors"
                  >
                    Schedule Story
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E6DFD5]">
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="px-4 py-2 rounded-full text-sm text-[#5C5752] hover:bg-[#F2EDE6]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => handlePublishOrSchedule('published')}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#2A5C45] hover:bg-[#1E4533] text-[#FAF8F5] text-sm font-semibold transition-colors disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {publishing ? 'Publishing…' : 'Publish now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-[#FAF8F5] overflow-y-auto">
          <div className="sticky top-0 bg-[#FAF8F5]/95 border-b border-[#E6DFD5] px-6 h-16 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#8A837C]">
              Reader Preview · {stats.readingTime} min read
            </span>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="px-4 py-1.5 rounded-full bg-[#1A1816] text-[#FAF8F5] text-xs font-medium"
            >
              Back to Editor
            </button>
          </div>
          <article className="max-w-3xl mx-auto px-6 py-12">
            {coverImageUrl && (
              <img src={coverImageUrl} alt="" className="w-full max-h-[420px] object-cover rounded-2xl mb-8" />
            )}
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-tight mb-4">
              {title || 'Untitled Story'}
            </h1>
            {subtitle && <p className="font-serif text-xl text-[#5C5752] mb-8">{subtitle}</p>}
            <div className="vellum-prose" dangerouslySetInnerHTML={{ __html: contentHtml }} />
          </article>
        </div>
      )}

      {/* Version History Drawer */}
      {showVersions && (
        <div className="fixed inset-0 z-50 bg-[#1A1816]/40 flex justify-end">
          <div className="w-full max-w-md bg-[#FFFFFF] h-full p-6 overflow-y-auto shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-[#E6DFD5] pb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#B84A2F]" />
                <h3 className="font-serif text-xl font-semibold">Version History</h3>
              </div>
              <button type="button" onClick={() => setShowVersions(false)} className="p-1 rounded-full hover:bg-[#F2EDE6]">
                <X className="w-5 h-5" />
              </button>
            </div>
            {versions.length === 0 ? (
              <p className="text-sm text-[#5C5752]">No saved versions yet.</p>
            ) : (
              <div className="space-y-3">
                {versions.map((v) => (
                  <div key={v.id} className="p-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#8A837C]">
                      <span className="font-semibold text-[#1A1816]">Version {v.version_number}</span>
                      <span>{formatRelativeTime(v.created_at)}</span>
                    </div>
                    <p className="text-sm font-medium text-[#1A1816] truncate">{v.title}</p>
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(v.id)}
                      className="text-xs font-semibold text-[#B84A2F] hover:underline"
                    >
                      Restore this version
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
