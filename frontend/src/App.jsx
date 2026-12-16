<<<<<<< HEAD
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import PostDetail from './pages/PostDetail';
import CreatePost from './pages/CreatePost';
import EditPost from './pages/EditPost';

function App() {
  return (
    <div className="app">
      <div className="gradient-bg" />
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/post/:id" element={<PostDetail />} />
          <Route path="/create" element={<CreatePost />} />
          <Route path="/edit/:id" element={<EditPost />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
=======
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';

import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { WritePage } from './pages/WritePage';
import { StoryPage } from './pages/StoryPage';
import { TopicPage } from './pages/TopicPage';
import { SearchPage } from './pages/SearchPage';
import { ProfilePage } from './pages/ProfilePage';
import { PublicationsPage } from './pages/PublicationsPage';
import { PublicationHomePage } from './pages/PublicationHomePage';
import { PublicationManagePage } from './pages/PublicationManagePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { DashboardPage } from './pages/DashboardPage';
import { MembershipPage } from './pages/MembershipPage';
import { AdminPage } from './pages/AdminPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/reset-password" element={<AuthPage initialMode="reset" />} />

              <Route path="/write" element={<WritePage />} />
              <Route path="/edit/:id" element={<WritePage />} />

              <Route path="/story/:slug" element={<StoryPage />} />
              <Route path="/topic/:slug" element={<TopicPage mode="topic" />} />
              <Route path="/tag/:slug" element={<TopicPage mode="tag" />} />
              <Route path="/search" element={<SearchPage />} />

              <Route path="/u/:username" element={<ProfilePage />} />

              <Route path="/publications" element={<PublicationsPage />} />
              <Route path="/pub/:slug" element={<PublicationHomePage />} />
              <Route path="/pub/:slug/manage" element={<PublicationManagePage />} />

              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/membership" element={<MembershipPage />} />
              <Route path="/admin" element={<AdminPage />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
>>>>>>> a2f36f43b88ae8c26c8ff6d6222277cc5353714d
