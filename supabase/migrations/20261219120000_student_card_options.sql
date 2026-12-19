-- Card options for the student area (v2): vertical poster cover, art mode,
-- title on/off, badge and the shape of the course card on the student home.
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS poster_url text,
  ADD COLUMN IF NOT EXISTS card_art_mode text NOT NULL DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS card_show_title boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS card_badge text,
  ADD COLUMN IF NOT EXISTS home_card_aspect text NOT NULL DEFAULT '2:3';

ALTER TABLE public.courses
  DROP CONSTRAINT IF EXISTS courses_card_art_mode_check,
  ADD CONSTRAINT courses_card_art_mode_check CHECK (card_art_mode IN ('auto', 'art')),
  DROP CONSTRAINT IF EXISTS courses_home_card_aspect_check,
  ADD CONSTRAINT courses_home_card_aspect_check CHECK (home_card_aspect IN ('2:3', '4:5', '1:1', '16:9')),
  DROP CONSTRAINT IF EXISTS courses_card_badge_length_check,
  ADD CONSTRAINT courses_card_badge_length_check CHECK (card_badge IS NULL OR char_length(card_badge) <= 20);
