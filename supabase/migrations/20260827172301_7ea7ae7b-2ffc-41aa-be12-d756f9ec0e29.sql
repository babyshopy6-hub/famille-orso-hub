CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

ALTER TABLE public.event_rsvps
  ADD COLUMN IF NOT EXISTS response text NOT NULL DEFAULT 'yes',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.event_rsvps
  DROP CONSTRAINT IF EXISTS event_rsvps_response_check;

ALTER TABLE public.event_rsvps
  ADD CONSTRAINT event_rsvps_response_check CHECK (response IN ('yes','no','maybe'));

CREATE UNIQUE INDEX IF NOT EXISTS event_rsvps_event_member_key
  ON public.event_rsvps (event_id, member_id);

DROP TRIGGER IF EXISTS update_event_rsvps_updated_at ON public.event_rsvps;
CREATE TRIGGER update_event_rsvps_updated_at
  BEFORE UPDATE ON public.event_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();