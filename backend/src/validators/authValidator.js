const { body } = require('express-validator');

const registerValidator = [
  body('fullName').trim().isLength({ min: 2, max: 120 }).withMessage('Full name must be between 2 and 120 characters.'),
  body('username')
    .trim()
    .toLowerCase()
    .matches(/^[a-z0-9_]{3,30}$/)
    .withMessage('Username must be 3-30 lowercase letters, numbers, or underscores.'),
  body('email').trim().isEmail().normalizeEmail().withMessage('Please provide a valid email address.'),
  body('password').isLength({ min: 8, max: 100 }).withMessage('Password must be at least 8 characters long.'),
];

const loginValidator = [
  body('identifier').trim().notEmpty().withMessage('Email or username is required.'),
  body('password').notEmpty().withMessage('Password is required.'),
];

const forgotPasswordValidator = [
  body('email').trim().isEmail().normalizeEmail().withMessage('Please enter a valid email address.'),
];

const resetPasswordValidator = [
  body('token').trim().notEmpty().withMessage('Reset token is required.'),
  body('password').isLength({ min: 8, max: 100 }).withMessage('New password must be at least 8 characters long.'),
];

const changePasswordValidator = [
  body('currentPassword').notEmpty().withMessage('Current password is required.'),
  body('newPassword').isLength({ min: 8, max: 100 }).withMessage('New password must be at least 8 characters long.'),
];

module.exports = {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
  changePasswordValidator,
};
