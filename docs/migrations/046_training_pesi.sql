-- ═══════════════════════════════════════════════════════════════════════════
-- MIGRATION 046 — I pesi più pesanti che hai (Ste, 11/11, docs/test-batteria-revisione-2026-11.md)
-- Nel setup del Corpo il ragazzo scrive il manubrio, il kettlebell e il bilanciere (con tutti i
-- dischi) più pesanti che ha. Un esercizio che chiede di più esce con il suo peso più alto e le
-- ripetizioni dello stesso lavoro (lib/pesoDisponibile.ts, strato di lettura del piano).
--   training_pesi  JSONB { "manubrio": 12, "kettlebell": 16, "bilanciere": 60 }  (tutti facoltativi)
-- Scritta SOLO via /api/training/setup. Senza questa migration il setup salva il resto e
-- risponde pesiSalvati: false.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS training_pesi JSONB;

-- ─── FINE ─────────────────────────────────────────────────────────────────
