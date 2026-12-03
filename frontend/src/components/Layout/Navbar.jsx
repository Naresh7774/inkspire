import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookMarked,
  BookOpen,
  Feather,
  LayoutDashboard,
  LogOut,
  Search,
  Settings,
  Shield,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { InkspireLogo } from '../Brand/InkspireLogo';
import { Avatar } from '../Common/Avatar';
import { useAuth } from '../../context/AuthContext';
import { searchApi } from '../../api/services';

export function Navbar() {
  const { user, unreadCount, logout } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const [showSearchDrop, setShowSearchDrop] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const searchRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchDrop(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setSuggestions(null);
      return;
    }
    const id = setTimeout(async () => {
      try {
        const res = await searchApi.suggestions(query.trim());
        setSuggestions(res);
      } catch {
        // ignore transient search errors
      }
    }, 220);
    return () => clearTimeout(id);
  }, [query]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setShowSearchDrop(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const hasSuggestions =
    suggestions &&
    (suggestions.articles?.length ||
      suggestions.authors?.length ||
      suggestions.publications?.length ||
      suggestions.topics?.length);

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E6DFD5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 flex-1 min-w-0">
          <Link to="/" className="shrink-0">
            <InkspireLogo size="md" />
          </Link>

          <div ref={searchRef} className="relative flex-1 max-w-sm hidden sm:block">
            <form onSubmit={handleSearchSubmit}>
              <Search className="w-4 h-4 text-[#8A837C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onFocus={() => setShowSearchDrop(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSearchDrop(true);
                }}
                placeholder="Search essays, authors, topics..."
                className="w-full pl-10 pr-4 py-2 rounded-full bg-[#F2EDE6]/80 border border-transparent focus:border-[#D5CCC0] focus:bg-[#FFFFFF] text-sm text-[#1A1816] placeholder-[#8A837C] outline-none transition-all"
              />
            </form>

            {showSearchDrop && query.trim() && (
              <div className="absolute left-0 right-0 mt-2 bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl shadow-xl overflow-hidden z-50">
                {!hasSuggestions ? (
                  <button
                    type="button"
                    onClick={handleSearchSubmit}
                    className="w-full px-4 py-3 text-left text-sm text-[#5C5752] hover:bg-[#FAF8F5]"
                  >
                    Search Inkspire for <span className="font-semibold text-[#1A1816]">"{query}"</span>
                  </button>
                ) : (
                  <div className="divide-y divide-[#F2EDE6] max-h-96 overflow-y-auto">
                    {suggestions.articles?.length > 0 && (
                      <div className="p-2">
                        <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#8A837C]">
                          Stories
                        </p>
                        {suggestions.articles.map((a) => (
                          <Link
                            key={a.id}
                            to={`/story/${a.slug}`}
                            onClick={() => setShowSearchDrop(false)}
                            className="block px-2.5 py-2 rounded-lg hover:bg-[#FAF8F5] text-sm font-medium text-[#1A1816] truncate"
                          >
                            {a.title}
                          </Link>
                        ))}
                      </div>
                    )}
                    {suggestions.authors?.length > 0 && (
                      <div className="p-2">
                        <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#8A837C]">
                          Authors
                        </p>
                        {suggestions.authors.map((u) => (
                          <Link
                            key={u.id}
                            to={`/u/${u.username}`}
                            onClick={() => setShowSearchDrop(false)}
                            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-[#FAF8F5]"
                          >
                            <Avatar src={u.avatar_url} name={u.full_name} size="xs" />
                            <span className="text-sm text-[#1A1816]">{u.full_name}</span>
                            <span className="text-xs text-[#8A837C]">@{u.username}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                    {suggestions.publications?.length > 0 && (
                      <div className="p-2">
                        <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#8A837C]">
                          Publications
                        </p>
                        {suggestions.publications.map((p) => (
                          <Link
                            key={p.id}
                            to={`/pub/${p.slug}`}
                            onClick={() => setShowSearchDrop(false)}
                            className="block px-2.5 py-1.5 rounded-lg hover:bg-[#FAF8F5] text-sm text-[#1A1816]"
                          >
                            {p.name}
                          </Link>
                        ))}
                      </div>
                    )}
                    {suggestions.topics?.length > 0 && (
                      <div className="p-2 flex flex-wrap gap-1.5">
                        {suggestions.topics.map((t) => (
                          <Link
                            key={t.id}
                            to={`/tag/${t.slug}`}
                            onClick={() => setShowSearchDrop(false)}
                            className="px-2.5 py-1 rounded-full bg-[#F2EDE6] hover:bg-[#E6DFD5] text-xs text-[#1A1816]"
                          >
                            #{t.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/publications"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-[#5C5752] hover:text-[#1A1816] transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            Publications
          </Link>

          <Link
            to="/membership"
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-[#2A5C45] hover:bg-[#2A5C45]/10 rounded-full transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {user?.membership_tier === 'premium' ? 'Patron' : 'Membership'}
          </Link>

          {user ? (
            <>
              <Link
                to="/write"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium text-[#1A1816] hover:bg-[#F2EDE6] transition-colors"
              >
                <Feather className="w-4 h-4 text-[#B84A2F]" />
                <span>Write</span>
              </Link>

              <Link
                to="/notifications"
                className="relative p-2 rounded-full text-[#5C5752] hover:text-[#1A1816] hover:bg-[#F2EDE6] transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B84A2F] text-[#FFFFFF] text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>

              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowMenu((v) => !v)}
                  className="flex items-center gap-2 rounded-full p-0.5 hover:ring-2 hover:ring-[#E6DFD5] transition-all"
                  aria-label="Open account menu"
                >
                  <Avatar src={user.avatar_url} name={user.full_name} size="sm" verified={user.is_verified} />
                </button>

                {showMenu && (
                  <div className="absolute right-0 mt-2 w-64 bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl shadow-xl py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-[#F2EDE6]">
                      <p className="text-sm font-semibold text-[#1A1816] truncate">{user.full_name}</p>
                      <p className="text-xs text-[#8A837C] truncate">@{user.username}</p>
                    </div>
                    <div className="py-1">
                      <Link
                        to={`/u/${user.username}`}
                        onClick={() => setShowMenu(false)}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#1A1816] hover:bg-[#FAF8F5]"
                      >
                        <User className="w-4 h-4 text-[#5C5752]" /> Profile
                      </Link>
                      <Link
                        to="/dashboard"
                        onClick={() => setShowMenu(false)}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#1A1816] hover:bg-[#FAF8F5]"
                      >
                        <LayoutDashboard className="w-4 h-4 text-[#5C5752]" /> Studio & Stories
                      </Link>
                      <Link
                        to="/dashboard?tab=bookmarks"
                        onClick={() => setShowMenu(false)}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#1A1816] hover:bg-[#FAF8F5]"
                      >
                        <BookMarked className="w-4 h-4 text-[#5C5752]" /> Reading List
                      </Link>
                      <Link
                        to="/publications"
                        onClick={() => setShowMenu(false)}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#1A1816] hover:bg-[#FAF8F5]"
                      >
                        <Users className="w-4 h-4 text-[#5C5752]" /> Publications
                      </Link>
                      <Link
                        to="/dashboard?tab=settings"
                        onClick={() => setShowMenu(false)}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#1A1816] hover:bg-[#FAF8F5]"
                      >
                        <Settings className="w-4 h-4 text-[#5C5752]" /> Settings
                      </Link>
                      {['admin', 'moderator'].includes(user.role) && (
                        <Link
                          to="/admin"
                          onClick={() => setShowMenu(false)}
                          className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-[#B84A2F] hover:bg-[#FAF8F5]"
                        >
                          <Shield className="w-4 h-4" /> Moderation & Admin
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-[#F2EDE6] pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          setShowMenu(false);
                          await logout();
                          navigate('/');
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#5C5752] hover:bg-[#FAF8F5] hover:text-[#1A1816]"
                      >
                        <LogOut className="w-4 h-4" /> Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/auth?mode=login"
                className="px-3.5 py-1.5 text-sm font-medium text-[#1A1816] hover:text-[#B84A2F] transition-colors"
              >
                Sign in
              </Link>
              <Link
                to="/auth?mode=register"
                className="px-4 py-2 rounded-full bg-[#1A1816] hover:bg-[#B84A2F] text-[#FAF8F5] text-sm font-medium transition-colors"
              >
                Start writing
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
