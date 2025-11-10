-- Users table
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    firebase_uid TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    status TEXT CHECK(status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
    role TEXT CHECK(role IN ('user', 'admin')) DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

-- Dance videos table
CREATE TABLE IF NOT EXISTS dance_videos (
    id TEXT PRIMARY KEY,
    youtube_video_id TEXT NOT NULL,
    dance_name TEXT NOT NULL,
    date DATETIME NOT NULL,
    date_added DATETIME DEFAULT CURRENT_TIMESTAMP,
    video_length INTEGER NOT NULL,
    number_of_moves INTEGER DEFAULT 0,
    class_level TEXT,
    event TEXT,
    description TEXT,
    uploaded_by TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_videos_dance_name ON dance_videos(dance_name);
CREATE INDEX IF NOT EXISTS idx_videos_date_added ON dance_videos(date_added);
CREATE INDEX IF NOT EXISTS idx_videos_uploaded_by ON dance_videos(uploaded_by);

-- Dance moves table
CREATE TABLE IF NOT EXISTS dance_moves (
    id TEXT PRIMARY KEY,
    video_id TEXT NOT NULL,
    name TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    FOREIGN KEY (video_id) REFERENCES dance_videos(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_moves_video_id ON dance_moves(video_id);
CREATE INDEX IF NOT EXISTS idx_moves_name ON dance_moves(name);

-- Audit log table
CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    user_name TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_log(timestamp DESC);

-- Triggers for updated_at
CREATE TRIGGER IF NOT EXISTS update_users_timestamp 
AFTER UPDATE ON users
BEGIN
    UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_videos_timestamp 
AFTER UPDATE ON dance_videos
BEGIN
    UPDATE dance_videos SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;
