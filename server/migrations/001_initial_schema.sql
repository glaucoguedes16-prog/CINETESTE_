-- ============================================================================
-- CINETESTE — MIGRATION 001: ESQUEMA RELACIONAL INICIAL
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  phone TEXT,
  preferred_cinema_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
  email TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cinemas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  hours TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  cinema_id TEXT NOT NULL REFERENCES cinemas(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  name TEXT NOT NULL,
  technology TEXT NOT NULL,
  rows_count INTEGER NOT NULL DEFAULT 10,
  cols_count INTEGER NOT NULL DEFAULT 12,
  price_multiplier REAL NOT NULL DEFAULT 1.0
);

CREATE TABLE IF NOT EXISTS movies (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  tagline TEXT,
  overview TEXT NOT NULL,
  genres_json TEXT NOT NULL,
  duration INTEGER,
  rating TEXT,
  year INTEGER,
  director TEXT,
  cast_json TEXT NOT NULL,
  poster TEXT,
  backdrop TEXT,
  trailer TEXT,
  score REAL,
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL,
  cinema_id TEXT NOT NULL REFERENCES cinemas(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  room_number INTEGER NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('Legendado', 'Dublado')),
  base_price REAL NOT NULL DEFAULT 48.0
);

CREATE TABLE IF NOT EXISTS seat_locks (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  seat_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  UNIQUE(session_id, seat_id)
);

CREATE TABLE IF NOT EXISTS seat_blocks (
  session_id TEXT NOT NULL,
  seat_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'Manutenção / Bloqueio Administrativo',
  PRIMARY KEY (session_id, seat_id)
);

CREATE TABLE IF NOT EXISTS pricing_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  inteira REAL NOT NULL DEFAULT 48.0,
  meia REAL NOT NULL DEFAULT 24.0,
  vip_surcharge REAL NOT NULL DEFAULT 18.0,
  imax_surcharge REAL NOT NULL DEFAULT 12.0,
  lock_ttl_seconds INTEGER NOT NULL DEFAULT 600
);

CREATE TABLE IF NOT EXISTS snacks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price REAL NOT NULL,
  category TEXT NOT NULL,
  size TEXT,
  cups INTEGER,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  code TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  session_id TEXT NOT NULL,
  cinema_name TEXT NOT NULL,
  film_id TEXT NOT NULL,
  film_title TEXT NOT NULL,
  poster TEXT,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  room INTEGER NOT NULL,
  room_name TEXT NOT NULL,
  format TEXT NOT NULL,
  seats_json TEXT NOT NULL,
  inteira_qty INTEGER NOT NULL,
  meia_qty INTEGER NOT NULL,
  snacks_json TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  total REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'checked_in', 'cancelled')),
  purchased_at TEXT NOT NULL
);
