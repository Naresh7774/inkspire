const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { calculateReadingTime, buildExcerpt } = require('./helpers');

async function seedDb() {
  console.log('Seeding Inkspire database...');
  const passwordHash = await bcrypt.hash('Vellum2026!', 10);

  // 1. Seed Categories
  const categories = [
    { name: 'Technology', slug: 'technology', description: 'Software architecture, AI, systems, and the tools shaping tomorrow.', icon: 'Cpu', order: 1 },
    { name: 'Design & Craft', slug: 'design-craft', description: 'Typography, interfaces, industrial craft, and visual storytelling.', icon: 'Compass', order: 2 },
    { name: 'Culture & Essays', slug: 'culture-essays', description: 'Long-form essays on modern life, art, books, and society.', icon: 'BookOpen', order: 3 },
    { name: 'Science', slug: 'science', description: 'Biology, physics, climate, and frontier research explained clearly.', icon: 'Atom', order: 4 },
    { name: 'Work & Strategy', slug: 'work-strategy', description: 'Product leadership, independent publishing, and creative economics.', icon: 'Briefcase', order: 5 },
    { name: 'Philosophy', slug: 'philosophy', description: 'Ethics, epistemology, and enduring questions of human thought.', icon: 'Feather', order: 6 },
    { name: 'Engineering', slug: 'engineering', description: 'Deep dives into distributed systems, databases, and performance.', icon: 'Code2', order: 7 },
    { name: 'Writing', slug: 'writing', description: 'The craft of clear prose, editing, and finding your voice.', icon: 'PenTool', order: 8 },
  ];

  for (const cat of categories) {
    await db.query(
      `INSERT INTO categories (name, slug, description, icon, display_order, is_featured)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE description = VALUES(description), display_order = VALUES(display_order)`,
      [cat.name, cat.slug, cat.description, cat.icon, cat.order]
    );
  }

  // 2. Seed Users
  const users = [
    {
      username: 'elena_vance',
      email: 'elena@vellum.press',
      fullName: 'Elena Vance',
      bio: 'Editorial Director & essayist exploring slow technology, typography, and digital humanities.',
      role: 'admin',
      tier: 'premium',
      verified: 1,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
      social: { website: 'https://elenavance.example', twitter: '@elenavance', github: 'elenavance' },
    },
    {
      username: 'marcus_chen',
      email: 'marcus@vellum.press',
      fullName: 'Marcus Chen',
      bio: 'Principal systems engineer writing about distributed databases, consensus, and reliability.',
      role: 'user',
      tier: 'premium',
      verified: 1,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
      social: { website: 'https://marcuschen.dev', github: 'marcuschen' },
    },
    {
      username: 'claire_moreau',
      email: 'claire@vellum.press',
      fullName: 'Claire Moreau',
      bio: 'Design researcher & typographer. Obsessed with editorial grids and tactile interfaces.',
      role: 'user',
      tier: 'free',
      verified: 1,
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&auto=format&fit=crop&q=80',
      social: { twitter: '@clairemoreau', linkedin: 'claire-moreau' },
    },
    {
      username: 'arjun_nair',
      email: 'arjun@vellum.press',
      fullName: 'Arjun Nair',
      bio: 'Science communicator covering climate modeling, clean energy, and urban ecology.',
      role: 'moderator',
      tier: 'premium',
      verified: 0,
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&auto=format&fit=crop&q=80',
      social: { website: 'https://arjunnair.org' },
    },
  ];

  const userIds = {};
  for (const u of users) {
    await db.query(
      `INSERT INTO users (username, email, password_hash, full_name, bio, avatar_url, social_links, role, membership_tier, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), bio = VALUES(bio)`,
      [u.username, u.email, passwordHash, u.fullName, u.bio, u.avatar, JSON.stringify(u.social), u.role, u.tier, u.verified]
    );
    const row = await db.queryOne('SELECT id FROM users WHERE username = ?', [u.username]);
    userIds[u.username] = row.id;

    await db.query(
      `INSERT IGNORE INTO user_settings (user_id, preferred_topics) VALUES (?, ?)`,
      [row.id, JSON.stringify(['technology', 'design-craft', 'culture-essays'])]
    );
  }

  // 3. Seed Publications
  await db.query(
    `INSERT INTO publications (name, slug, tagline, description, logo_url, cover_url, owner_id, is_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE tagline = VALUES(tagline)`,
    [
      'The Quiet Stack',
      'the-quiet-stack',
      'Long-form engineering and craft without the hype cycle.',
      'An independent publication featuring deep technical retrospectives, database internals, and calm software design.',
      'https://images.unsplash.com/photo-1518770660439-4636190af475?w=240&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1400&auto=format&fit=crop&q=80',
      userIds.marcus_chen,
    ]
  );

  await db.query(
    `INSERT INTO publications (name, slug, tagline, description, logo_url, cover_url, owner_id, is_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE tagline = VALUES(tagline)`,
    [
      'Margin & Measure',
      'margin-and-measure',
      'Essays on typography, editorial architecture, and visual literacy.',
      'Exploring how form shapes comprehension across print traditions and modern screens.',
      'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=240&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=1400&auto=format&fit=crop&q=80',
      userIds.claire_moreau,
    ]
  );

  const pubStack = await db.queryOne('SELECT id FROM publications WHERE slug = ?', ['the-quiet-stack']);
  const pubMargin = await db.queryOne('SELECT id FROM publications WHERE slug = ?', ['margin-and-measure']);

  await db.query(
    `INSERT IGNORE INTO publication_members (publication_id, user_id, role, status, invited_by, joined_at)
     VALUES (?, ?, 'owner', 'active', ?, NOW()),
            (?, ?, 'editor', 'active', ?, NOW()),
            (?, ?, 'owner', 'active', ?, NOW()),
            (?, ?, 'writer', 'active', ?, NOW())`,
    [
      pubStack.id, userIds.marcus_chen, userIds.marcus_chen,
      pubStack.id, userIds.elena_vance, userIds.marcus_chen,
      pubMargin.id, userIds.claire_moreau, userIds.claire_moreau,
      pubMargin.id, userIds.elena_vance, userIds.claire_moreau,
    ]
  );

  // 4. Seed Tags
  const tagNames = ['Architecture', 'Typography', 'Databases', 'Editorial', 'MySQL', 'Design Systems', 'Climate', 'Writing Craft', 'Slow Tech', 'Distributed Systems'];
  const tagIds = {};
  for (const name of tagNames) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await db.query(
      `INSERT INTO tags (name, slug, usage_count) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      [name, slug]
    );
    const row = await db.queryOne('SELECT id FROM tags WHERE slug = ?', [slug]);
    tagIds[slug] = row.id;
  }

  // 5. Seed Articles
  const catRows = await db.query('SELECT id, slug FROM categories');
  const cats = Object.fromEntries(catRows.map((c) => [c.slug, c.id]));

  const sampleArticles = [
    {
      authorId: userIds.elena_vance,
      publicationId: pubMargin.id,
      categoryId: cats['culture-essays'],
      title: 'Why the Best Digital Interfaces Still Feel Like Paper',
      subtitle: 'What five hundred years of bookmaking can teach software designers about attention, pacing, and quiet clarity.',
      slug: 'why-the-best-digital-interfaces-still-feel-like-paper',
      cover: 'https://images.unsplash.com/photo-1519682337058-a94d519337bc?w=1200&auto=format&fit=crop&q=80',
      visibility: 'public',
      isFeatured: 1,
      views: 4280,
      claps: 640,
      tags: ['typography', 'editorial', 'slow-tech'],
      html: `<p>Every screen competes for your peripheral vision. Badges pulse, sidebars slide, and metrics demand to be refreshed. Yet when we settle into an essay that truly holds us, the frame disappears and only rhythm remains.</p>
<h2>The Architecture of a Page</h2>
<p>Renaissance printers discovered something modern product teams relearn every decade: margins are not wasted real estate. Margins give the eye a resting place at the end of every line and establish trust before a single sentence is read.</p>
<blockquote>Good typography is the quiet hospitality of thought—it prepares a room where complex ideas can sit without shouting.</blockquote>
<p>When we constrain line length to roughly sixty-five characters and soften stark digital white into warm ivory, reading fatigue drops measurably. Comprehension follows comfort.</p>
<h2>Designing for Deliberate Pacing</h2>
<ul><li>Favor clear hierarchy over decorative chrome.</li><li>Let paragraphs breathe with generous vertical rhythm.</li><li>Treat reader highlights and margin notes as first-class dialogue, not noise.</li></ul>
<p>Software does not need to imitate parchment literally, but it can honor the same contract with the reader: uninterrupted space to think.</p>`,
    },
    {
      authorId: userIds.marcus_chen,
      publicationId: pubStack.id,
      categoryId: cats['engineering'],
      title: 'Designing MySQL Schemas That Survive Ten Million Stories',
      subtitle: 'Lessons from normalizing feeds, full-text indexes, counter caches, and avoiding silent lock contention in high-read publishing platforms.',
      slug: 'designing-mysql-schemas-that-survive-ten-million-stories',
      cover: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200&auto=format&fit=crop&q=80',
      visibility: 'public',
      isFeatured: 1,
      views: 3910,
      claps: 520,
      tags: ['architecture', 'databases', 'mysql'],
      html: `<p>Most publishing platforms start simple: a posts table, a users table, and a handful of joins. Then real traffic arrives—claps burst in, notifications fan out, and a single unindexed feed query stalls the entire pool.</p>
<h2>Separate High-Churn Counters from Cold Metadata</h2>
<p>When thousands of readers clap for an essay simultaneously, running <code>COUNT(*)</code> across an engagement table on every homepage render wastes I/O. Maintaining atomic counter columns alongside a unique <code>(article_id, user_id)</code> engagement table gives you both auditability and millisecond feed reads.</p>
<pre><code>CREATE UNIQUE INDEX uq_claps_article_user ON claps (article_id, user_id);
CREATE INDEX idx_articles_feed ON articles (status, visibility, published_at);</code></pre>
<h2>Composite Indexes Match Access Paths</h2>
<p>Every homepage tab corresponds to a distinct index order: chronological publishing uses <code>(status, visibility, published_at)</code>, while trending sorts leverage pre-computed engagement signals without filesorts.</p>`,
    },
    {
      authorId: userIds.claire_moreau,
      publicationId: pubMargin.id,
      categoryId: cats['design-craft'],
      title: 'Optical Balance: Why Centering by Math Often Looks Wrong',
      subtitle: 'Understanding human visual perception, overshoot, and baseline alignment when crafting bespoke editorial marks.',
      slug: 'optical-balance-why-centering-by-math-looks-wrong',
      cover: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?w=1200&auto=format&fit=crop&q=80',
      visibility: 'members_only',
      isFeatured: 0,
      views: 2150,
      claps: 385,
      tags: ['typography', 'design-systems'],
      html: `<p>Place a triangle inside a square using exact bounding-box coordinates and it will immediately look as if it is sliding downward. Our visual cortex measures center of mass, not bounding boxes.</p>
<h2>Training Your Eye for Weight</h2>
<p>Serif letterforms curve past the baseline deliberately. Without optical overshoot, round glyphs like <em>O</em> and <em>C</em> appear smaller than flat-bottomed letters like <em>H</em> and <em>E</em>.</p>
<blockquote>Precision in design is measured by how effortless the result feels to the reader, never by the neatness of the coordinate grid.</blockquote>
<p>The next time a button label or icon feels slightly off, trust your eye over your inspector—nudge it by two pixels and watch the tension dissolve.</p>`,
    },
    {
      authorId: userIds.arjun_nair,
      publicationId: null,
      categoryId: cats['science'],
      title: 'Urban Forests and the Microclimate Revolution',
      subtitle: 'How pocket woodlands and reflective streetscapes are cooling dense neighborhoods by up to four degrees Celsius.',
      slug: 'urban-forests-and-the-microclimate-revolution',
      cover: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1200&auto=format&fit=crop&q=80',
      visibility: 'public',
      isFeatured: 0,
      views: 1840,
      claps: 290,
      tags: ['climate', 'architecture'],
      html: `<p>Across dense cities from Lyon to Bengaluru, urban planners are discovering that small, tightly planted native groves outperform isolated ornamental trees when it comes to cooling asphalt corridors.</p>
<h2>Canopy Density Matters</h2>
<p>Evapotranspiration and layered shade work together like a natural heat pump. Even a quarter-acre pocket forest measurably lowers nighttime surface temperatures in surrounding blocks.</p>
<p>When cities pair shaded walkways with permeable soil basins, stormwater retention and pedestrian comfort rise in tandem.</p>`,
    },
    {
      authorId: userIds.elena_vance,
      publicationId: null,
      categoryId: cats['writing'],
      title: 'The Second-Draft Rule: Cutting Thirty Percent Without Losing Soul',
      subtitle: 'A practical editing checklist for turning rambling notes into crisp, memorable essays.',
      slug: 'the-second-draft-rule-cutting-thirty-percent',
      cover: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=1200&auto=format&fit=crop&q=80',
      visibility: 'public',
      isFeatured: 0,
      views: 2790,
      claps: 475,
      tags: ['writing-craft', 'editorial'],
      html: `<p>First drafts exist to tell yourself what you think. Second drafts exist to help someone else feel why it matters.</p>
<h2>Find Your True Opening Paragraph</h2>
<p>Most writers warm up for two paragraphs before their real thesis arrives. Try deleting your first two hundred words in a fresh version snapshot—more often than not, the essay snaps into focus immediately.</p>
<ol><li>Replace vague adverbs with concrete verbs.</li><li>Cut throat-clearing transitions between sections.</li><li>Read the opening and closing paragraphs aloud back to back.</li></ol>`,
    },
  ];

  for (const a of sampleArticles) {
    const readingTime = calculateReadingTime(a.html);
    const excerpt = buildExcerpt(a.html, a.subtitle);
    await db.query(
      `INSERT INTO articles (author_id, publication_id, category_id, title, subtitle, slug, content_html, excerpt, cover_image_url, status, visibility, is_featured, published_at, reading_time_minutes, views_count, claps_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, NOW(), ?, ?, ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title), subtitle = VALUES(subtitle), is_featured = VALUES(is_featured)`,
      [a.authorId, a.publicationId, a.categoryId, a.title, a.subtitle, a.slug, a.html, excerpt, a.cover, a.visibility, a.isFeatured, readingTime, a.views, a.claps]
    );
    const artRow = await db.queryOne('SELECT id FROM articles WHERE slug = ?', [a.slug]);
    for (const tagSlug of a.tags) {
      if (tagIds[tagSlug]) {
        await db.query('INSERT IGNORE INTO article_tags (article_id, tag_id) VALUES (?, ?)', [artRow.id, tagIds[tagSlug]]);
      }
    }
  }

  // 6. Seed Follows & Subscriptions
  await db.query(
    `INSERT IGNORE INTO follows (follower_id, following_id)
     VALUES (?, ?), (?, ?), (?, ?)`,
    [
      userIds.claire_moreau, userIds.elena_vance,
      userIds.arjun_nair, userIds.elena_vance,
      userIds.elena_vance, userIds.marcus_chen,
    ]
  );

  await db.query(
    `INSERT IGNORE INTO subscriptions (user_id, plan_code, status, provider, amount_cents, current_period_start, current_period_end)
     VALUES (?, 'annual', 'active', 'mock_stripe', 4800, NOW(), DATE_ADD(NOW(), INTERVAL 1 YEAR)),
            (?, 'monthly', 'active', 'mock_stripe', 500, NOW(), DATE_ADD(NOW(), INTERVAL 1 MONTH))`,
    [userIds.elena_vance, userIds.marcus_chen]
  );

  console.log('Seed complete! Demo accounts (password: Vellum2026!): elena@vellum.press (admin), marcus@vellum.press, claire@vellum.press, arjun@vellum.press');
}

if (require.main === module) {
  seedDb()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Failed to seed database:', err.message);
      process.exit(1);
    });
}

module.exports = { seedDb };
