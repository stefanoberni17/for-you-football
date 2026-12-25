-- ═══════════════════════════════════════════════════════════════════════════
-- MIGRATION 047 — Gambe indolenzite nel check-in (24/12)
-- Dalla revisione delle regole del Corpo: i dolori muscolari sono il voto del mattino più legato alla settimana dopo.
-- 0 = per niente, 10 = molto. Lo chiede solo a chi usa il Corpo. Senza questa migration il check-in si salva come prima.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS gambe_indolenzite SMALLINT
  CHECK (gambe_indolenzite IS NULL OR gambe_indolenzite BETWEEN 0 AND 10);
