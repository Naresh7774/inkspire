import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Check, Plus, Settings, Users, X } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { publicationApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function PublicationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [allPubs, setAllPubs] = useState([]);
  const [myPubs, setMyPubs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [allRes, myRes] = await Promise.all([
        publicationApi.list({ limit: 30 }),
        user ? publicationApi.my() : Promise.resolve([]),
      ]);
      setAllPubs(allRes.items || []);
      setMyPubs(myRes || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user?.id]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth?mode=login');
      return;
    }
    setCreating(true);
    try {
      const pub = await publicationApi.create({ name, tagline, description });
      showToast(`Publication "${pub.name}" created!`, 'success');
      setShowCreate(false);
      setName('');
      setTagline('');
      setDescription('');
      navigate(`/pub/${pub.slug}`);
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not create publication', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleInviteRespond = async (slug, accept) => {
    try {
      await publicationApi.respondInvite(slug, accept);
      showToast(accept ? 'Joined publication!' : 'Invitation declined', accept ? 'success' : 'info');
      load();
    } catch (err) {
      showToast(err.friendlyMessage || 'Failed to respond', 'error');
    }
  };

  const pendingInvites = myPubs.filter((p) => p.membership_status === 'pending');
  const activeMyPubs = myPubs.filter((p) => p.membership_status === 'active');

  return (
    <EditorialShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6DFD5] pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B84A2F] mb-1">
              Editorial Collectives
            </p>
            <h1 className="font-serif text-4xl font-semibold">Publications on Inkspire</h1>
            <p className="text-sm text-[#5C5752] mt-1">
              Shared editorial homes curated by editors and independent writers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (user ? setShowCreate(true) : navigate('/auth?mode=login'))}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1A1816] hover:bg-[#B84A2F] text-[#FAF8F5] text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" /> Launch a publication
          </button>
        </div>

        {/* Pending Invitations */}
        {pendingInvites.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#B84A2F]">
              Pending Contributor Invitations
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {pendingInvites.map((p) => (
                <div
                  key={p.id}
                  className="p-5 rounded-2xl bg-[#FDF0C4]/40 border border-[#E5B94C] flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-serif text-lg font-semibold text-[#1A1816]">{p.name}</p>
                    <p className="text-xs text-[#5C5752]">
                      Invited as <strong className="capitalize">{p.role}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleInviteRespond(p.slug, true)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#2A5C45] text-[#FAF8F5] text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInviteRespond(p.slug, false)}
                      className="px-3 py-1.5 rounded-full border border-[#D5CCC0] text-xs font-medium"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* My Publications */}
        {activeMyPubs.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold">Your Publications</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {activeMyPubs.map((p) => (
                <div key={p.id} className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    {p.logo_url ? (
                      <img src={p.logo_url} alt="" className="w-12 h-12 rounded-xl object-cover border border-[#E6DFD5]" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[#F2EDE6] flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-[#5C5752]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link to={`/pub/${p.slug}`} className="font-serif text-xl font-semibold text-[#1A1816] hover:text-[#B84A2F]">
                        {p.name}
                      </Link>
                      <p className="text-xs text-[#8A837C] capitalize">{p.role} · {p.articles_count} stories</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#F2EDE6]">
                    <Link to={`/pub/${p.slug}`} className="text-xs font-semibold text-[#1A1816] hover:text-[#B84A2F]">
                      View homepage →
                    </Link>
                    {['owner', 'editor'].includes(p.role) && (
                      <Link
                        to={`/pub/${p.slug}/manage`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A5C45] hover:underline"
                      >
                        <Settings className="w-3.5 h-3.5" /> Manage
                        {p.pending_submissions_count > 0 && (
                          <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#B84A2F] text-[#FFFFFF] text-[10px]">
                            {p.pending_submissions_count}
                          </span>
                        )}
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Directory */}
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold">Discover Publications</h2>
          {loading ? (
            <p className="text-sm text-[#8A837C]">Loading publications…</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {allPubs.map((p) => (
                <Link
                  key={p.id}
                  to={`/pub/${p.slug}`}
                  className="group bg-[#FFFFFF] border border-[#E6DFD5] hover:border-[#B84A2F] rounded-2xl overflow-hidden transition-all flex flex-col"
                >
                  {p.cover_url && (
                    <img src={p.cover_url} alt="" className="w-full h-32 object-cover border-b border-[#E6DFD5]" />
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        {p.logo_url && (
                          <img src={p.logo_url} alt="" className="w-9 h-9 rounded-lg object-cover border border-[#E6DFD5]" />
                        )}
                        <h3 className="font-serif text-xl font-semibold text-[#1A1816] group-hover:text-[#B84A2F]">
                          {p.name}
                        </h3>
                      </div>
                      {p.tagline && <p className="text-sm text-[#5C5752] line-clamp-2">{p.tagline}</p>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-[#8A837C] pt-2">
                      <span>{p.articles_count} stories</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" /> {p.members_count} contributors
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Create Publication Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-[#1A1816]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold">Launch a Publication</h3>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Publication Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Pacific Review"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD5] text-sm outline-none focus:border-[#B84A2F]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="A crisp one-line editorial mission"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD5] text-sm outline-none focus:border-[#B84A2F]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#5C5752] mb-1">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What kinds of stories do you publish?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD5] text-sm outline-none focus:border-[#B84A2F]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-[#5C5752]">
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-6 py-2 rounded-full bg-[#2A5C45] text-[#FAF8F5] text-sm font-semibold"
              >
                {creating ? 'Creating…' : 'Create Publication'}
              </button>
            </div>
          </form>
        </div>
      )}
    </EditorialShell>
  );
}
