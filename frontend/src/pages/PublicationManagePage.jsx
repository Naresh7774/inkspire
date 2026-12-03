import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Trash2, Upload, UserPlus, X } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { Avatar } from '../components/Common/Avatar';
import { publicationApi } from '../api/services';
import { useToast } from '../context/ToastContext';

export function PublicationManagePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [pub, setPub] = useState(null);
  const [members, setMembers] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [tab, setTab] = useState('submissions');

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [inviteIdentifier, setInviteIdentifier] = useState('');
  const [inviteRole, setInviteRole] = useState('writer');
  const [rejectNotes, setRejectNotes] = useState({});

  const load = async () => {
    try {
      const [pubData, membersData, subsData] = await Promise.all([
        publicationApi.bySlug(slug),
        publicationApi.members(slug),
        publicationApi.submissions(slug),
      ]);
      setPub(pubData);
      setName(pubData.name);
      setTagline(pubData.tagline || '');
      setDescription(pubData.description || '');
      setMembers(membersData || []);
      setSubmissions(subsData || []);
    } catch (err) {
      showToast(err.friendlyMessage || 'Access denied', 'error');
      navigate(`/pub/${slug}`);
    }
  };

  useEffect(() => {
    load();
  }, [slug]);

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    try {
      await publicationApi.update(slug, { name, tagline, description });
      showToast('Publication details updated', 'success');
      load();
    } catch (err) {
      showToast(err.friendlyMessage || 'Update failed', 'error');
    }
  };

  const handleAssetUpload = async (field, file) => {
    if (!file) return;
    try {
      const uploaded = await publicationApi.uploadImage(slug, file);
      await publicationApi.update(slug, { [field]: uploaded.url });
      showToast('Publication branding updated', 'success');
      load();
    } catch (err) {
      showToast(err.friendlyMessage || 'Upload failed', 'error');
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteIdentifier.trim()) return;
    try {
      await publicationApi.invite(slug, { identifier: inviteIdentifier.trim(), role: inviteRole });
      showToast('Contributor invited!', 'success');
      setInviteIdentifier('');
      load();
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not invite user', 'error');
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await publicationApi.updateRole(slug, userId, role);
      showToast('Member role updated', 'success');
      load();
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not update role', 'error');
    }
  };

  const handleRemoveMember = async (userId) => {
    try {
      await publicationApi.removeMember(slug, userId);
      showToast('Member removed', 'info');
      load();
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not remove member', 'error');
    }
  };

  const handleReview = async (subId, decision) => {
    try {
      await publicationApi.reviewSubmission(slug, subId, {
        decision,
        editor_note: rejectNotes[subId] || null,
      });
      showToast(decision === 'approved' ? 'Story approved & published!' : 'Submission declined', 'success');
      load();
    } catch (err) {
      showToast(err.friendlyMessage || 'Review action failed', 'error');
    }
  };

  const handleRemoveStory = async (articleId) => {
    try {
      await publicationApi.removeArticle(slug, articleId);
      showToast('Story detached from publication', 'info');
      load();
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not remove story', 'error');
    }
  };

  if (!pub) return <EditorialShell><div className="p-12 text-center text-sm">Loading console…</div></EditorialShell>;

  return (
    <EditorialShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link to={`/pub/${slug}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5752] hover:text-[#1A1816] mb-2">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to {pub.name}
            </Link>
            <h1 className="font-serif text-3xl font-semibold">Editorial Console · {pub.name}</h1>
          </div>
        </div>

        <div className="flex items-center gap-5 border-b border-[#E6DFD5]">
          {[
            { id: 'submissions', label: `Submissions (${submissions.filter((s) => s.status === 'pending').length})` },
            { id: 'stories', label: `Published Stories (${pub.articles?.length || 0})` },
            { id: 'writers', label: `Writers & Editors (${members.length})` },
            { id: 'settings', label: 'Branding & Settings' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-3 text-sm font-medium border-b-2 transition-colors ${
                tab === t.id ? 'border-[#1A1816] text-[#1A1816]' : 'border-transparent text-[#8A837C] hover:text-[#1A1816]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'submissions' && (
          <div className="space-y-4">
            {submissions.length === 0 ? (
              <p className="text-sm text-[#5C5752] bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-8 text-center">
                No article submissions yet.
              </p>
            ) : (
              submissions.map((s) => (
                <div key={s.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase mb-2 ${
                        s.status === 'pending'
                          ? 'bg-[#FDF0C4] text-[#1A1816]'
                          : s.status === 'approved'
                          ? 'bg-[#2A5C45]/10 text-[#2A5C45]'
                          : 'bg-[#B84A2F]/10 text-[#B84A2F]'
                      }`}>
                        {s.status}
                      </span>
                      <h3 className="font-serif text-xl font-semibold">{s.title}</h3>
                      <p className="text-xs text-[#5C5752]">
                        Submitted by <strong>{s.author_name}</strong> (@{s.author_username}) · {s.reading_time_minutes} min read
                      </p>
                    </div>
                    {s.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleReview(s.id, 'approved')}
                          className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-[#2A5C45] text-[#FAF8F5] text-xs font-semibold"
                        >
                          <Check className="w-3.5 h-3.5" /> Accept & Publish
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReview(s.id, 'rejected')}
                          className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full border border-[#B84A2F] text-[#B84A2F] text-xs font-semibold"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                  {s.status === 'pending' && (
                    <input
                      type="text"
                      value={rejectNotes[s.id] || ''}
                      onChange={(e) => setRejectNotes((p) => ({ ...p, [s.id]: e.target.value }))}
                      placeholder="Optional editor note for the writer…"
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] text-xs outline-none"
                    />
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'stories' && (
          <div className="space-y-3">
            {(pub.articles || []).map((a) => (
              <div key={a.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <Link to={`/story/${a.slug}`} className="font-serif text-lg font-semibold hover:text-[#B84A2F]">
                    {a.title}
                  </Link>
                  <p className="text-xs text-[#8A837C]">By {a.author_name} · {a.claps_count} claps</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveStory(a.id)}
                  className="text-xs text-[#B84A2F] hover:underline"
                >
                  Remove from publication
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'writers' && (
          <div className="space-y-6">
            <form onSubmit={handleInvite} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5 flex flex-wrap items-center gap-3">
              <UserPlus className="w-4 h-4 text-[#B84A2F]" />
              <input
                type="text"
                required
                value={inviteIdentifier}
                onChange={(e) => setInviteIdentifier(e.target.value)}
                placeholder="Invite by username or email…"
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm outline-none"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-[#E6DFD5] text-sm outline-none"
              >
                <option value="writer">Writer</option>
                <option value="editor">Editor</option>
              </select>
              <button type="submit" className="px-5 py-2 rounded-full bg-[#1A1816] text-[#FAF8F5] text-sm font-medium">
                Send Invite
              </button>
            </form>

            <div className="space-y-3">
              {members.map((m) => (
                <div key={m.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-xl p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar src={m.avatar_url} name={m.full_name} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{m.full_name}</p>
                      <p className="text-xs text-[#8A837C]">@{m.username} · {m.status}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.role === 'owner' ? (
                      <span className="px-3 py-1 rounded-full bg-[#F2EDE6] text-xs font-semibold">Owner</span>
                    ) : (
                      <>
                        <select
                          value={m.role}
                          onChange={(e) => handleRoleChange(m.user_id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-[#E6DFD5] text-xs"
                        >
                          <option value="writer">Writer</option>
                          <option value="editor">Editor</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.user_id)}
                          className="p-1.5 text-[#8A837C] hover:text-[#B84A2F]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <form onSubmit={handleSaveDetails} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-[#D5CCC0] cursor-pointer hover:border-[#B84A2F]">
                <Upload className="w-4 h-4 text-[#5C5752]" />
                <span className="text-xs font-medium">Upload Publication Logo</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleAssetUpload('logo_url', e.target.files?.[0])} />
              </label>
              <label className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-[#D5CCC0] cursor-pointer hover:border-[#B84A2F]">
                <Upload className="w-4 h-4 text-[#5C5752]" />
                <span className="text-xs font-medium">Upload Cover Banner</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleAssetUpload('cover_url', e.target.files?.[0])} />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD5] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD5] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Description</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD5] text-sm"
              />
            </div>
            <button type="submit" className="px-6 py-2.5 rounded-full bg-[#2A5C45] text-[#FAF8F5] text-sm font-semibold">
              Save Changes
            </button>
          </form>
        )}
      </div>
    </EditorialShell>
  );
}
