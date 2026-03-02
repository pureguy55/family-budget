-- ============================================================
-- FamilyBudget Supabase Schema
-- ============================================================

-- 1. PROFILES (auth.users 확장)
-- Supabase는 인증을 auth.users로 관리하므로,
-- 앱 전용 사용자 데이터는 profiles 테이블에 저장합니다.
CREATE TABLE profiles (
  id          UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT        NOT NULL,
  full_name   TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. CATEGORIES
CREATE TABLE categories (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name        TEXT        NOT NULL,
  type        TEXT        NOT NULL CHECK (type IN ('income', 'expense')),
  color       TEXT,                          -- 예: '#FF6B6B'
  icon        TEXT,                          -- 예: 'shopping-cart'
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (user_id, name, type)               -- 같은 사용자 내 중복 카테고리 방지
);

-- 3. TRANSACTIONS
CREATE TABLE transactions (
  id           UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID           NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type         TEXT           NOT NULL CHECK (type IN ('income', 'expense')),
  amount       NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  category_id  UUID           REFERENCES categories(id) ON DELETE SET NULL,
  description  TEXT,
  date         DATE           NOT NULL DEFAULT CURRENT_DATE,
  created_at   TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_transactions_user_id    ON transactions(user_id);
CREATE INDEX idx_transactions_date       ON transactions(date DESC);
CREATE INDEX idx_transactions_type       ON transactions(type);
CREATE INDEX idx_transactions_category   ON transactions(category_id);
CREATE INDEX idx_categories_user_id      ON categories(user_id);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================
ALTER TABLE profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories   ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- profiles: 본인 row만 조회/수정 가능
CREATE POLICY "profiles: self access"
  ON profiles FOR ALL
  USING (auth.uid() = id);

-- categories: 본인 데이터만 접근 가능
CREATE POLICY "categories: owner access"
  ON categories FOR ALL
  USING (auth.uid() = user_id);

-- transactions: 본인 데이터만 접근 가능
CREATE POLICY "transactions: owner access"
  ON transactions FOR ALL
  USING (auth.uid() = user_id);

-- ============================================================
-- TRIGGER: auth.users 가입 시 profiles 자동 생성
-- ============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- TRIGGER: updated_at 자동 갱신
-- ============================================================
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON transactions
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ============================================================
-- SEED: 기본 카테고리 (선택 사항 — 신규 사용자에게 복사하려면
--       handle_new_user() 트리거 안에서 INSERT하면 됩니다)
-- ============================================================
-- 수입 카테고리
-- INSERT INTO categories (user_id, name, type, color, icon) VALUES
--   ('<user_id>', '급여',    'income',  '#4CAF50', 'briefcase'),
--   ('<user_id>', '부업',    'income',  '#8BC34A', 'star'),
--   ('<user_id>', '이자/배당','income', '#CDDC39', 'trending-up');

-- 지출 카테고리
-- INSERT INTO categories (user_id, name, type, color, icon) VALUES
--   ('<user_id>', '식비',    'expense', '#F44336', 'utensils'),
--   ('<user_id>', '교통',    'expense', '#FF9800', 'car'),
--   ('<user_id>', '주거/공과금','expense','#9C27B0','home'),
--   ('<user_id>', '쇼핑',    'expense', '#E91E63', 'shopping-bag'),
--   ('<user_id>', '의료',    'expense', '#00BCD4', 'heart'),
--   ('<user_id>', '문화/여가','expense','#3F51B5', 'film');

-- ============================================================
-- FAMILY GROUPS & INVITATIONS MIGRATION
-- ============================================================

-- family_groups: 가족 그룹
CREATE TABLE family_groups (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  owner_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- family_members: 그룹 ↔ 사용자 매핑
CREATE TABLE family_members (
  family_group_id UUID NOT NULL REFERENCES family_groups(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role            TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (family_group_id, user_id)
);

-- invitations: 초대 토큰
CREATE TABLE invitations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_group_id UUID NOT NULL REFERENCES family_groups(id) ON DELETE CASCADE,
  invited_by      UUID NOT NULL REFERENCES profiles(id),
  email           TEXT NOT NULL,
  token           TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','expired')),
  expires_at      TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS
ALTER TABLE family_groups  ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations    ENABLE ROW LEVEL SECURITY;

CREATE POLICY "family_groups: member read"
  ON family_groups FOR SELECT
  USING (id IN (SELECT family_group_id FROM family_members WHERE user_id = auth.uid()));

CREATE POLICY "family_groups: owner all"
  ON family_groups FOR ALL
  USING (owner_id = auth.uid());

CREATE POLICY "family_members: self or owner"
  ON family_members FOR ALL
  USING (user_id = auth.uid()
    OR family_group_id IN (SELECT id FROM family_groups WHERE owner_id = auth.uid()));

CREATE POLICY "invitations: owner manage"
  ON invitations FOR ALL
  USING (invited_by = auth.uid());

CREATE POLICY "invitations: token read (anon)"
  ON invitations FOR SELECT
  USING (true);  -- Edge Function에서 token 조회 필요
