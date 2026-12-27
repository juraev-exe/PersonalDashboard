-- Tighter limits for device sync. Safe to run twice, and it changes no saved data.
--
-- Anyone who opens the website can start a sync code, and there are only a few places.
-- Once your own devices are linked, close the door to new codes:
--   UPDATE public.lifeos_sync_setup SET accepts_new = FALSE;
-- Devices that already sync carry on, and more devices can still join with your code.

CREATE TABLE IF NOT EXISTS public.lifeos_sync_setup (
  only_row BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (only_row),
  accepts_new BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO public.lifeos_sync_setup DEFAULT VALUES ON CONFLICT DO NOTHING;
ALTER TABLE public.lifeos_sync_setup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lifeos_sync_setup FROM PUBLIC, anon, authenticated;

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
  -- Before anything is written. The app sends at most 1,000,000 characters at a time.
  IF (SELECT coalesce(sum(length(x.data)), 0) FROM jsonb_to_recordset(p_rows) AS x(data TEXT)) > 2000000 THEN
    RAISE EXCEPTION 'too much at once';
  END IF;
  v_space := encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');

  IF NOT EXISTS (SELECT 1 FROM public.lifeos_sync_spaces WHERE id = v_space) THEN
    -- Anyone who opens the website can call this, so strangers must not be able to fill the database.
    PERFORM pg_advisory_xact_lock(hashtextextended('lifeos_sync_spaces', 0));
    IF NOT coalesce((SELECT accepts_new FROM public.lifeos_sync_setup), FALSE)
      OR (SELECT count(*) FROM public.lifeos_sync_spaces) >= 10 THEN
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

REVOKE ALL ON FUNCTION public.lifeos_sync_push(TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lifeos_sync_push(TEXT, JSONB) TO anon, authenticated;
