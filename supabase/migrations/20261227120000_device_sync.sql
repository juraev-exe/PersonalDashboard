-- Sync between one person's devices, without accounts.
--
-- Devices share a secret. The server stores only its hash (the space) and rows that were
-- encrypted on the device, so it can neither read the data nor recreate the secret.
-- The tables are closed to everyone. The two functions below are the only way in.

CREATE TABLE IF NOT EXISTS public.lifeos_sync_spaces (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS public.lifeos_sync_seq;

CREATE TABLE IF NOT EXISTS public.lifeos_sync_records (
  space TEXT NOT NULL REFERENCES public.lifeos_sync_spaces (id) ON DELETE CASCADE,
  key TEXT NOT NULL CHECK (length(key) <= 64),
  data TEXT NOT NULL CHECK (length(data) <= 1000000),
  changed_at BIGINT NOT NULL,
  seq BIGINT NOT NULL,
  PRIMARY KEY (space, key)
);

CREATE INDEX IF NOT EXISTS lifeos_sync_records_space_seq ON public.lifeos_sync_records (space, seq);

ALTER TABLE public.lifeos_sync_spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lifeos_sync_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lifeos_sync_spaces, public.lifeos_sync_records FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.lifeos_sync_seq FROM PUBLIC, anon, authenticated;

-- Saves rows. A row only replaces an older version of itself.
CREATE OR REPLACE FUNCTION public.lifeos_sync_push(p_secret TEXT, p_rows JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_space TEXT;
BEGIN
  IF p_secret IS NULL OR p_secret !~ '^[A-Za-z0-9_-]{43}$' THEN
    RAISE EXCEPTION 'invalid secret';
  END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) > 500 THEN
    RAISE EXCEPTION 'invalid rows';
  END IF;
  v_space := encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');

  IF NOT EXISTS (SELECT 1 FROM public.lifeos_sync_spaces WHERE id = v_space) THEN
    -- Anyone who opens the website can call this, so strangers must not be able to fill the database.
    PERFORM pg_advisory_xact_lock(hashtextextended('lifeos_sync_spaces', 0));
    IF (SELECT count(*) FROM public.lifeos_sync_spaces) >= 10 THEN
      RAISE EXCEPTION 'no more spaces';
    END IF;
    INSERT INTO public.lifeos_sync_spaces (id) VALUES (v_space) ON CONFLICT DO NOTHING;
  END IF;

  -- One push at a time, so rows become visible in the order of their numbers and no pull skips one.
  PERFORM pg_advisory_xact_lock(hashtextextended(v_space, 0));
  INSERT INTO public.lifeos_sync_records AS r (space, key, data, changed_at, seq)
  SELECT v_space, n.key, n.data, n.changed_at, nextval('public.lifeos_sync_seq')
  FROM (
    SELECT DISTINCT ON (x.key) x.key, x.data, x.changed_at
    FROM jsonb_to_recordset(p_rows) AS x(key TEXT, data TEXT, changed_at BIGINT)
    ORDER BY x.key, x.changed_at DESC
  ) n
  ON CONFLICT (space, key) DO UPDATE
    SET data = EXCLUDED.data, changed_at = EXCLUDED.changed_at, seq = EXCLUDED.seq
    WHERE EXCLUDED.changed_at > r.changed_at;

  IF (SELECT coalesce(sum(length(data)), 0) FROM public.lifeos_sync_records WHERE space = v_space) > 40000000 THEN
    RAISE EXCEPTION 'space is full';
  END IF;
END;
$$;

-- Everything saved after p_since, oldest first.
CREATE OR REPLACE FUNCTION public.lifeos_sync_pull(p_secret TEXT, p_since BIGINT)
RETURNS TABLE (key TEXT, data TEXT, changed_at BIGINT, seq BIGINT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT r.key, r.data, r.changed_at, r.seq
  FROM public.lifeos_sync_records r
  WHERE r.space = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') AND r.seq > p_since
  ORDER BY r.seq
  LIMIT 500;
$$;

REVOKE ALL ON FUNCTION public.lifeos_sync_push(TEXT, JSONB), public.lifeos_sync_pull(TEXT, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lifeos_sync_push(TEXT, JSONB), public.lifeos_sync_pull(TEXT, BIGINT) TO anon, authenticated;
