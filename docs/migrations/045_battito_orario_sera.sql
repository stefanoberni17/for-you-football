-- ═══════════════════════════════════════════════════════════════════════════
-- MIGRATION 045 — Il battito alla stessa ora, e anche la sera (15/12)
-- Ste: «dovremmo fare in modo che gli utenti lo facciano allo stesso orario ogni mattina
-- (e se vogliono anche alla sera), quando si mette quanto dormito».
-- - battito_ora: quando è stata presa la misura del mattino (per l'orario solito e il confronto).
-- - battito_sera_*: la misura della sera, facoltativa, in colonne sue: non entra nel confronto del mattino.
-- Senza questa migration il mattino si salva come prima (senza ora) e la sera non si salva.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS battito_ora TIMESTAMPTZ;
ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS battito_sera_bpm SMALLINT
  CHECK (battito_sera_bpm IS NULL OR battito_sera_bpm BETWEEN 30 AND 220);
ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS battito_sera_rmssd SMALLINT
  CHECK (battito_sera_rmssd IS NULL OR battito_sera_rmssd BETWEEN 0 AND 400);
ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS battito_sera_qualita TEXT
  CHECK (battito_sera_qualita IS NULL OR battito_sera_qualita IN ('buona', 'media', 'scarsa'));
ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS battito_sera_ora TIMESTAMPTZ;
