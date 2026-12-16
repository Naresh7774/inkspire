const db = require('../config/db');

let timer = null;

async function processScheduledArticles() {
  try {
    const due = await db.query(
      `SELECT id FROM articles WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= NOW()`
    );
    if (!due.length) return;

    const ids = due.map((r) => r.id);
    const placeholders = ids.map(() => '?').join(',');
    await db.query(
      `UPDATE articles SET status = 'published', published_at = scheduled_at, scheduled_at = NULL WHERE id IN (${placeholders})`,
      ids
    );
    console.log(`[Inkspire Scheduler] Published ${ids.length} scheduled story(s).`);
  } catch (err) {
    if (err.code !== 'ER_NO_SUCH_TABLE' && err.code !== 'ECONNREFUSED') {
      console.error('[Inkspire Scheduler] Error:', err.message);
    }
  }
}

function startScheduler(intervalMs = 30000) {
  if (timer) return;
  timer = setInterval(processScheduledArticles, intervalMs);
  if (timer.unref) timer.unref();
}

function stopScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = {
  processScheduledArticles,
  startScheduler,
  stopScheduler,
};
