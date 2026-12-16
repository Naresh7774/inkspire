const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

const PLANS = [
  {
    code: 'free',
    name: 'Reader',
    price_cents: 0,
    interval: 'forever',
    tagline: 'Essential reading and independent publishing.',
    features: [
      'Read all public essays and stories',
      'Write, edit, and publish unlimited stories',
      'Create and join publications',
      'Highlights, claps, bookmarks, and responses',
    ],
  },
  {
    code: 'monthly',
    name: 'Inkspire Patron Monthly',
    price_cents: 500,
    interval: 'month',
    tagline: 'Unlock every Patron-only essay and support independent writers.',
    features: [
      'Unlimited access to Patron-only deep dives',
      'Support writers directly from your readership',
      'Patron badge on profile and responses',
      'Priority early access to new editorial features',
    ],
  },
  {
    code: 'annual',
    name: 'Inkspire Patron Annual',
    price_cents: 4800,
    interval: 'year',
    tagline: 'Save 20% with annual patronage.',
    features: [
      'Everything in Patron Monthly',
      '20% annual savings ($4/month equivalent)',
      'Patron badge & curated quarterly digests',
    ],
  },
];

router.get('/plans', (req, res) => {
  res.json({ success: true, data: PLANS });
});

router.get(
  '/status',
  requireAuth,
  asyncHandler(async (req, res) => {
    const subscription = await db.queryOne(
      `SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`,
      [req.user.id]
    );
    res.json({
      success: true,
      data: {
        membership_tier: req.user.membership_tier,
        subscription,
        payment_gateway: 'mock_stripe (architecture ready for live Stripe integration)',
      },
    });
  })
);

router.post(
  '/subscribe',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { plan_code } = req.body;
    const plan = PLANS.find((p) => p.code === plan_code && p.code !== 'free');
    if (!plan) {
      throw new AppError('Select either monthly or annual Patron plan.', 400, 'INVALID_PLAN');
    }

    const intervalSql = plan.code === 'annual' ? 'INTERVAL 1 YEAR' : 'INTERVAL 1 MONTH';
    const providerSubId = `mock_sub_${req.user.id}_${Date.now()}`;

    await db.withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE subscriptions SET status = 'canceled' WHERE user_id = ? AND status = 'active'`,
        [req.user.id]
      );
      await conn.execute(
        `INSERT INTO subscriptions (user_id, plan_code, status, provider, provider_subscription_id, amount_cents, current_period_start, current_period_end)
         VALUES (?, ?, 'active', 'mock_stripe', ?, ?, NOW(), DATE_ADD(NOW(), ${intervalSql}))`,
        [req.user.id, plan.code, providerSubId, plan.price_cents]
      );
      await conn.execute(`UPDATE users SET membership_tier = 'premium' WHERE id = ?`, [req.user.id]);
    });

    const subscription = await db.queryOne(
      `SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`,
      [req.user.id]
    );
    res.json({
      success: true,
      message: `Welcome to ${plan.name}! (Simulated checkout — no real payment charged)`,
      data: { membership_tier: 'premium', subscription },
    });
  })
);

router.post(
  '/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    await db.withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE subscriptions SET status = 'canceled', cancel_at_period_end = 1 WHERE user_id = ? AND status = 'active'`,
        [req.user.id]
      );
      await conn.execute(`UPDATE users SET membership_tier = 'free' WHERE id = ?`, [req.user.id]);
    });
    res.json({
      success: true,
      message: 'Membership canceled. Your account is now on the Free Reader tier.',
      data: { membership_tier: 'free' },
    });
  })
);

module.exports = router;
