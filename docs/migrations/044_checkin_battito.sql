-- ═══════════════════════════════════════════════════════════════════════════
-- MIGRATION 044 — Il battito nel check-in del mattino (13/12, Ste: «la metterei nel check in»)
-- Facoltativo: il polpastrello sulla fotocamera dietro, un minuto, la pagina trova i battiti
-- (lib/battito.ts, provato sull'iPhone di Ste contro il polso il 13/12).
-- Si salvano il battito medio, la variabilità (RMSSD) e la qualità della misura.
-- Dato sulla salute: vale il consenso health_data che il check-in chiede già.
-- Senza questa migration il check-in si salva lo stesso, senza battito.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS battito_bpm SMALLINT
  CHECK (battito_bpm IS NULL OR battito_bpm BETWEEN 30 AND 220);
ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS battito_rmssd SMALLINT
  CHECK (battito_rmssd IS NULL OR battito_rmssd BETWEEN 0 AND 400);
ALTER TABLE daily_checkin ADD COLUMN IF NOT EXISTS battito_qualita TEXT
  CHECK (battito_qualita IS NULL OR battito_qualita IN ('buona', 'media', 'scarsa'));
