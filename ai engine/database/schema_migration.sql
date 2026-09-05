-- ============================================================================
-- CCTV-AI-Inspector Integration Pipeline — Supabase PostgreSQL Schema
-- ============================================================================
-- Run this migration against your Supabase PostgreSQL instance.
-- Idempotent: safe to re-run (uses IF NOT EXISTS / IF NOT EXISTS guards).
-- ============================================================================

-- ──────────────────────────────────────────────────────────────────────────────
-- 1. TABLES
-- ──────────────────────────────────────────────────────────────────────────────

-- 1a. institutes_ngos — core registry of NGOs / Institutes
CREATE TABLE IF NOT EXISTS institutes_ngos (
    institute_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255)  NOT NULL,
    registration_no VARCHAR(100)  UNIQUE,
    address         TEXT,
    city            VARCHAR(100),
    state           VARCHAR(100),
    target_lat      DOUBLE PRECISION,
    target_lng      DOUBLE PRECISION,
    anomaly_score   NUMERIC(5, 2) DEFAULT 0.00,
    cctv_url        VARCHAR(500),                         -- Insecam MJPEG stream URL
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- 1b. users — inspectors and other platform users
CREATE TABLE IF NOT EXISTS users (
    user_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name  VARCHAR(255) NOT NULL,
    email      VARCHAR(255) UNIQUE NOT NULL,
    role       VARCHAR(50)  NOT NULL DEFAULT 'inspector',
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 1c. inspection_assignments — links inspectors to institutes
CREATE TABLE IF NOT EXISTS inspection_assignments (
    assignment_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inspector_id   UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    institute_id   UUID NOT NULL REFERENCES institutes_ngos(institute_id) ON DELETE CASCADE,
    status         VARCHAR(30) NOT NULL DEFAULT 'assigned'
                     CHECK (status IN ('assigned', 'in_transit', 'at_site', 'completed', 'cancelled')),
    check_in_time  TIMESTAMPTZ,
    check_out_time TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ──────────────────────────────────────────────────────────────────────────────
-- 2. MIGRATION — add cctv_url if the table already exists without it
-- ──────────────────────────────────────────────────────────────────────────────

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name  = 'institutes_ngos'
          AND column_name = 'cctv_url'
    ) THEN
        ALTER TABLE institutes_ngos
            ADD COLUMN cctv_url VARCHAR(500);
        RAISE NOTICE 'Column cctv_url added to institutes_ngos.';
    ELSE
        RAISE NOTICE 'Column cctv_url already exists — skipping.';
    END IF;
END
$$;

-- ──────────────────────────────────────────────────────────────────────────────
-- 3. INDEXES — accelerate frequent queries
-- ──────────────────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_institutes_ngos_name
    ON institutes_ngos USING gin (to_tsvector('english', name));

CREATE INDEX IF NOT EXISTS idx_institutes_ngos_registration
    ON institutes_ngos (registration_no);

CREATE INDEX IF NOT EXISTS idx_assignments_institute_status
    ON inspection_assignments (institute_id, status);

-- ──────────────────────────────────────────────────────────────────────────────
-- 4. HELPER QUERY — check if an inspector is currently checked in
-- ──────────────────────────────────────────────────────────────────────────────
-- Use this parameterized query from the backend ($1 = institute_id).
-- NOTE: parentheses around the OR clause are critical for correct scoping.
--
-- SELECT
--     a.assignment_id,
--     u.full_name  AS inspector_name,
--     a.status,
--     a.check_in_time,
--     a.updated_at
-- FROM inspection_assignments a
-- JOIN users u ON a.inspector_id = u.user_id
-- WHERE a.institute_id = $1
--   AND a.status IN ('in_transit', 'at_site')
-- ORDER BY a.updated_at DESC
-- LIMIT 1;

-- ──────────────────────────────────────────────────────────────────────────────
-- 5. SEED DATA (development only — remove for production)
-- ──────────────────────────────────────────────────────────────────────────────

INSERT INTO institutes_ngos (institute_id, name, registration_no, address, city, state, target_lat, target_lng, anomaly_score, cctv_url)
VALUES
    ('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Hope Foundation India',     'NGO-MH-2024-001', '42 Linking Road, Bandra',     'Mumbai',    'Maharashtra', 19.0596,  72.8295,  12.50, 'http://82.64.237.163:8082/axis-cgi/mjpg/video.cgi'),
    ('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Green Earth Trust',         'NGO-DL-2024-002', '15 Connaught Place',          'New Delhi', 'Delhi',       28.6315,  77.2167,   4.20, NULL),
    ('c3d4e5f6-a7b8-9012-cdef-123456789012', 'Smile Care Society',        'NGO-KA-2024-003', '88 MG Road, Indiranagar',     'Bengaluru', 'Karnataka',   12.9716,  77.6412,  27.80, 'http://92.255.207.162:8080/mjpg/video.mjpg'),
    ('d4e5f6a7-b8c9-0123-defa-234567890123', 'Rural Uplift Foundation',   'NGO-RJ-2024-004', '7 Johari Bazaar',             'Jaipur',    'Rajasthan',   26.9124,  75.7873,   0.00, NULL)
ON CONFLICT (institute_id) DO UPDATE SET cctv_url = EXCLUDED.cctv_url;

INSERT INTO users (user_id, full_name, email, role)
VALUES
    ('11111111-aaaa-bbbb-cccc-dddddddddddd', 'Rajesh Kumar',   'rajesh.kumar@gov.in',   'inspector'),
    ('22222222-aaaa-bbbb-cccc-dddddddddddd', 'Priya Sharma',   'priya.sharma@gov.in',   'inspector'),
    ('33333333-aaaa-bbbb-cccc-dddddddddddd', 'Ankit Verma',    'ankit.verma@gov.in',    'inspector')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO inspection_assignments (assignment_id, inspector_id, institute_id, status, check_in_time)
VALUES
    ('aaaaaaaa-1111-2222-3333-444444444444', '11111111-aaaa-bbbb-cccc-dddddddddddd', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'at_site',    now() - interval '45 minutes'),
    ('bbbbbbbb-1111-2222-3333-444444444444', '22222222-aaaa-bbbb-cccc-dddddddddddd', 'c3d4e5f6-a7b8-9012-cdef-123456789012', 'in_transit', now() - interval '10 minutes'),
    ('cccccccc-1111-2222-3333-444444444444', '33333333-aaaa-bbbb-cccc-dddddddddddd', 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'completed',  now() - interval '2 hours')
ON CONFLICT (assignment_id) DO NOTHING;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
