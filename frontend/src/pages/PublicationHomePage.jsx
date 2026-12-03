import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Settings, Users } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { ArticleCard } from '../components/Articles/ArticleCard';
import { Avatar } from '../components/Common/Avatar';
import { publicationApi } from '../api/services';
import { useToast } from '../context/ToastContext';

export function PublicationHomePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [pub, setPub] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    publicationApi
      .bySlug(slug)
      .then(setPub)
      .catch((err) => {
        showToast(err.friendlyMessage || 'Publication not found', 'error');
        navigate('/publications');
      })
      .finally(() => setLoading(false));
  }, [slug, navigate, showToast]);

  if (loading || !pub) {
    return (
      <EditorialShell>
        <div className="max-w-5xl mx-auto px-6 py-16 animate-pulse space-y-4">
          <div className="h-44 bg-[#EAE3D9] rounded-2xl" />
        </div>
      </EditorialShell>
    );
  }

  const canManage = pub.my_membership?.status === 'active' && ['owner', 'editor'].includes(pub.my_membership.role);

  return (
    <EditorialShell>
      {/* Publication Masthead */}
      <section className="border-b border-[#E6DFD5] bg-[#FFFFFF]">
        {pub.cover_url && (
          <div className="h-48 sm:h-64 w-full overflow-hidden border-b border-[#E6DFD5]">
            <img src={pub.cover_url} alt={pub.name} className="w-full h-full object-cover" />
          </div>
        )}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            {pub.logo_url ? (
              <img src={pub.logo_url} alt="" className="w-16 h-16 rounded-2xl object-cover border border-[#E6DFD5]" />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#F2EDE6] flex items-center justify-center">
                <BookOpen className="w-7 h-7 text-[#5C5752]" />
              </div>
            )}
            <div className="space-y-1">
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1816]">{pub.name}</h1>
              {pub.tagline && <p className="text-base text-[#5C5752]">{pub.tagline}</p>}
              {pub.description && <p className="text-sm text-[#8A837C] max-w-2xl pt-1">{pub.description}</p>}
            </div>
          </div>
          {canManage && (
            <Link
              to={`/pub/${pub.slug}/manage`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1A1816] hover:bg-[#B84A2F] text-[#FAF8F5] text-sm font-medium transition-colors"
            >
              <Settings className="w-4 h-4" /> Manage Publication
            </Link>
          )}
        </div>
      </section>

      {/* Stories & Roster */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8">
          <h2 className="font-serif text-2xl font-semibold mb-4">Published Stories</h2>
          {pub.articles?.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#FFFFFF] border border-[#E6DFD5] text-center text-sm text-[#5C5752]">
              No stories published in {pub.name} yet.
            </div>
          ) : (
            pub.articles.map((a) => (
              <ArticleCard
                key={a.id}
                article={{ ...a, publication_name: pub.name, publication_slug: pub.slug }}
              />
            ))
          )}
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
            <h3 className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8A837C]">
              <Users className="w-4 h-4" /> Masthead & Writers ({pub.members?.length || 0})
            </h3>
            <div className="space-y-3.5">
              {(pub.members || []).map((m) => (
                <Link key={m.id} to={`/u/${m.username}`} className="flex items-center gap-3 group">
                  <Avatar src={m.avatar_url} name={m.full_name} size="sm" verified={Boolean(m.is_verified)} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1A1816] group-hover:text-[#B84A2F] truncate">
                      {m.full_name}
                    </p>
                    <p className="text-xs text-[#8A837C] capitalize">{m.role}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </EditorialShell>
  );
}
