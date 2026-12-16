import api from './client';

export const authApi = {
  register: (data) => api.post('/auth/register', data).then((r) => r.data.data),
  login: (data) => api.post('/auth/login', data).then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (data) => api.post('/auth/reset-password', data).then((r) => r.data),
  changePassword: (data) => api.post('/auth/change-password', data).then((r) => r.data),
};

export const userApi = {
  recommended: (limit = 5) => api.get('/users/discover/recommended', { params: { limit } }).then((r) => r.data.data),
  profile: (username) => api.get(`/users/${username}`).then((r) => r.data.data),
  updateProfile: (data) => api.put('/users/me', data).then((r) => r.data.data),
  uploadAvatar: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return api.post('/users/me/avatar', fd).then((r) => r.data.data);
  },
  uploadCover: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return api.post('/users/me/cover', fd).then((r) => r.data.data);
  },
  getSettings: () => api.get('/users/me/settings').then((r) => r.data.data),
  updateSettings: (data) => api.put('/users/me/settings', data).then((r) => r.data.data),
  follow: (id) => api.post(`/users/${id}/follow`).then((r) => r.data.data),
  unfollow: (id) => api.delete(`/users/${id}/follow`).then((r) => r.data.data),
  followers: (id, params) => api.get(`/users/${id}/followers`, { params }).then((r) => r.data.data),
  following: (id, params) => api.get(`/users/${id}/following`, { params }).then((r) => r.data.data),
};

export const articleApi = {
  feed: (params) => api.get('/articles/feed', { params }).then((r) => r.data.data),
  categories: () => api.get('/articles/categories').then((r) => r.data.data),
  recommendedTags: (limit = 12) => api.get('/articles/tags/recommended', { params: { limit } }).then((r) => r.data.data),
  myStories: (params) => api.get('/articles/my/stories', { params }).then((r) => r.data.data),
  create: (data) => api.post('/articles', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/articles/${id}`, data).then((r) => r.data.data),
  getForEdit: (id) => api.get(`/articles/${id}/edit`).then((r) => r.data.data),
  versions: (id) => api.get(`/articles/${id}/versions`).then((r) => r.data.data),
  restoreVersion: (id, versionId) => api.post(`/articles/${id}/versions/${versionId}/restore`).then((r) => r.data.data),
  delete: (id) => api.delete(`/articles/${id}`).then((r) => r.data.data),
  bySlug: (slug) => api.get(`/articles/${slug}`).then((r) => r.data.data),
};

export const engagementApi = {
  clap: (articleId, count = 1) => api.post(`/engagement/articles/${articleId}/clap`, { count }).then((r) => r.data.data),
  bookmark: (articleId, list_name = 'Reading List') =>
    api.post(`/engagement/articles/${articleId}/bookmark`, { list_name }).then((r) => r.data.data),
  unbookmark: (articleId) => api.delete(`/engagement/articles/${articleId}/bookmark`).then((r) => r.data.data),
  bookmarks: (params) => api.get('/engagement/bookmarks', { params }).then((r) => r.data.data),
  updateProgress: (articleId, progress_percent) =>
    api.post(`/engagement/articles/${articleId}/progress`, { progress_percent }).then((r) => r.data.data),
  history: (params) => api.get('/engagement/history', { params }).then((r) => r.data.data),
  clearHistory: () => api.delete('/engagement/history').then((r) => r.data.data),
  addHighlight: (articleId, data) => api.post(`/engagement/articles/${articleId}/highlights`, data).then((r) => r.data.data),
  updateHighlight: (id, data) => api.put(`/engagement/highlights/${id}`, data).then((r) => r.data.data),
  deleteHighlight: (id) => api.delete(`/engagement/highlights/${id}`).then((r) => r.data.data),
  comments: (articleId) => api.get(`/engagement/articles/${articleId}/comments`).then((r) => r.data.data),
  addComment: (articleId, data) => api.post(`/engagement/articles/${articleId}/comments`, data).then((r) => r.data.data),
  deleteComment: (id) => api.delete(`/engagement/comments/${id}`).then((r) => r.data.data),
  addReply: (commentId, content) => api.post(`/engagement/comments/${commentId}/replies`, { content }).then((r) => r.data.data),
  deleteReply: (id) => api.delete(`/engagement/replies/${id}`).then((r) => r.data.data),
  report: (data) => api.post('/engagement/reports', data).then((r) => r.data.data),
};

export const searchApi = {
  suggestions: (q) => api.get('/search/suggestions', { params: { q } }).then((r) => r.data.data),
  search: (params) => api.get('/search', { params }).then((r) => r.data.data),
};

export const publicationApi = {
  list: (params) => api.get('/publications', { params }).then((r) => r.data.data),
  my: () => api.get('/publications/my/all').then((r) => r.data.data),
  create: (data) => api.post('/publications', data).then((r) => r.data.data),
  bySlug: (slug) => api.get(`/publications/${slug}`).then((r) => r.data.data),
  update: (slug, data) => api.put(`/publications/${slug}`, data).then((r) => r.data.data),
  uploadImage: (slug, file) => {
    const fd = new FormData();
    fd.append('image', file);
    return api.post(`/publications/${slug}/upload`, fd).then((r) => r.data.data);
  },
  members: (slug) => api.get(`/publications/${slug}/members`).then((r) => r.data.data),
  invite: (slug, data) => api.post(`/publications/${slug}/members`, data).then((r) => r.data.data),
  respondInvite: (slug, accept) => api.post(`/publications/${slug}/invites/respond`, { accept }).then((r) => r.data.data),
  updateRole: (slug, userId, role) => api.put(`/publications/${slug}/members/${userId}`, { role }).then((r) => r.data.data),
  removeMember: (slug, userId) => api.delete(`/publications/${slug}/members/${userId}`).then((r) => r.data.data),
  submitArticle: (slug, article_id) => api.post(`/publications/${slug}/submissions`, { article_id }).then((r) => r.data.data),
  submissions: (slug) => api.get(`/publications/${slug}/submissions`).then((r) => r.data.data),
  reviewSubmission: (slug, subId, data) => api.post(`/publications/${slug}/submissions/${subId}/review`, data).then((r) => r.data.data),
  removeArticle: (slug, articleId) => api.delete(`/publications/${slug}/articles/${articleId}`).then((r) => r.data.data),
};

export const notificationApi = {
  list: (params) => api.get('/notifications', { params }).then((r) => r.data.data),
  markRead: (id) => api.post(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.post('/notifications/read-all').then((r) => r.data),
};

export const analyticsApi = {
  me: () => api.get('/analytics/me').then((r) => r.data.data),
};

export const membershipApi = {
  plans: () => api.get('/membership/plans').then((r) => r.data.data),
  status: () => api.get('/membership/status').then((r) => r.data.data),
  subscribe: (plan_code) => api.post('/membership/subscribe', { plan_code }).then((r) => r.data),
  cancel: () => api.post('/membership/cancel').then((r) => r.data),
};

export const adminApi = {
  stats: () => api.get('/admin/stats').then((r) => r.data.data),
  users: (params) => api.get('/admin/users', { params }).then((r) => r.data.data),
  updateUser: (id, data) => api.patch(`/admin/users/${id}`, data).then((r) => r.data),
  articles: (params) => api.get('/admin/articles', { params }).then((r) => r.data.data),
  updateArticle: (id, data) => api.patch(`/admin/articles/${id}`, data).then((r) => r.data),
  deleteArticle: (id) => api.delete(`/admin/articles/${id}`).then((r) => r.data),
  publications: () => api.get('/admin/publications').then((r) => r.data.data),
  updatePublication: (id, data) => api.patch(`/admin/publications/${id}`, data).then((r) => r.data),
  createCategory: (data) => api.post('/admin/categories', data).then((r) => r.data.data),
  deleteCategory: (id) => api.delete(`/admin/categories/${id}`).then((r) => r.data),
  reports: () => api.get('/admin/reports').then((r) => r.data.data),
  updateReport: (id, data) => api.patch(`/admin/reports/${id}`, data).then((r) => r.data),
};

export const uploadApi = {
  image: (file, folder = 'vellum/articles') => {
    const fd = new FormData();
    fd.append('image', file);
    fd.append('folder', folder);
    return api.post('/uploads/image', fd).then((r) => r.data.data);
  },
};
