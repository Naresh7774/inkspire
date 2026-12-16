import React from 'react';
import { Link } from 'react-router-dom';
import { Navbar } from './Navbar';
import { InkspireLogo } from '../Brand/InkspireLogo';

export function EditorialShell({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1A1816]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-[#E6DFD5] bg-[#FAF8F5] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#5C5752]">
          <div className="flex items-center gap-3">
            <InkspireLogo size="sm" />
            <span className="text-[#8A837C]">· Where Every Story Finds Its Voice</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/publications" className="hover:text-[#1A1816] transition-colors">Publications</Link>
            <Link to="/membership" className="hover:text-[#1A1816] transition-colors">Patronage</Link>
            <Link to="/search?q=technology" className="hover:text-[#1A1816] transition-colors">Explore</Link>
            <Link to="/write" className="hover:text-[#1A1816] transition-colors">Write on Inkspire</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
