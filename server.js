const express            = require('express');
const { DatabaseSync }   = require('node:sqlite');
const path               = require('path');

const app = express();
const db  = new DatabaseSync(path.join(__dirname, 'budget.db'));

// 테이블 초기화
db.exec(`
  CREATE TABLE IF NOT EXISTS entries (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    type       TEXT NOT NULL,
    category   TEXT NOT NULL,
    amount     REAL NOT NULL,
    memo       TEXT DEFAULT '',
    date       TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  )
`);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 월별 내역 조회
app.get('/api/entries', (req, res) => {
  const { year, month } = req.query;
  const mm   = String(month).padStart(2, '0');
  const rows = db.prepare(`
    SELECT * FROM entries
    WHERE strftime('%Y', date) = ? AND strftime('%m', date) = ?
    ORDER BY date DESC, created_at DESC
  `).all(year, mm);
  res.json(rows);
});

// 내역 추가
app.post('/api/entries', (req, res) => {
  const { type, category, amount, memo, date } = req.body;
  if (!type || !category || !amount || !date)
    return res.status(400).json({ error: '필수 항목 누락' });

  const result = db.prepare(`
    INSERT INTO entries (type, category, amount, memo, date)
    VALUES (?, ?, ?, ?, ?)
  `).run(type, category, Number(amount), memo || '', date);

  res.json({ id: result.lastInsertRowid });
});

// 내역 삭제
app.delete('/api/entries/:id', (req, res) => {
  db.prepare('DELETE FROM entries WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// 카테고리별 통계
app.get('/api/stats', (req, res) => {
  const { year, month } = req.query;
  const mm   = String(month).padStart(2, '0');
  const rows = db.prepare(`
    SELECT type, category, SUM(amount) as total
    FROM entries
    WHERE strftime('%Y', date) = ? AND strftime('%m', date) = ?
    GROUP BY type, category
    ORDER BY total DESC
  `).all(year, mm);
  res.json(rows);
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✅ 서버 실행 중 → http://localhost:${PORT}`);
});
