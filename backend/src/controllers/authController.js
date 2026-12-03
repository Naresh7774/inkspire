const { asyncHandler } = require('../middleware/errorHandler');
const authService = require('../services/authService');

const register = asyncHandler(async (req, res) => {
  const { fullName, username, email, password } = req.body;
  const data = await authService.register({ fullName, username, email, password });
  res.status(201).json({ success: true, data });
});

const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  const data = await authService.login({ identifier, password });
  res.json({ success: true, data });
});

const getMe = asyncHandler(async (req, res) => {
  const data = await authService.getMe(req.user.id);
  res.json({ success: true, data });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.forgotPassword(req.body.email);
  res.json({
    success: true,
    message: 'If an account matches that email, a reset link has been issued.',
    data,
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  await authService.resetPassword(token, password);
  res.json({ success: true, message: 'Password has been reset successfully.' });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await authService.changePassword(req.user.id, currentPassword, newPassword);
  res.json({ success: true, message: 'Password updated successfully.' });
});

const logout = asyncHandler(async (req, res) => {
  res.json({ success: true, message: 'Signed out successfully.' });
});

module.exports = {
  register,
  login,
  getMe,
  forgotPassword,
  resetPassword,
  changePassword,
  logout,
};
