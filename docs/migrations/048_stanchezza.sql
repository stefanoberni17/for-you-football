-- ═══════════════════════════════════════════════════════════════════════════
-- MIGRATION 048 — Che tipo di stanchezza è? (27/12, docs/lettura-360.md)
-- Una riga ogni volta che l'app chiede: perché l'ha chiesto, cosa ha risposto, cosa si è deciso e cosa ha detto la seduta.
-- Senza questa tabella l'app non chiede niente e tutto resta come prima.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS stanchezza_risposte (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data        DATE NOT NULL,
  motivo      TEXT NOT NULL CHECK (motivo IN ('due_giorni_molto', 'quattro_su_cinque', 'core_scendono')),
  tipo        TEXT CHECK (tipo IN ('spossato', 'meno_forza', 'muscoli')),              -- null = ha chiuso senza rispondere
  cambiato    TEXT CHECK (cambiato IN ('sonno', 'squadra', 'pensieri', 'malato', 'niente')),
  azione      TEXT CHECK (azione IN ('avanti', 'prova', 'riposo')),
  esito       TEXT CHECK (esito IN ('sensazione', 'vera', 'da_rivedere', 'non_si_vede')), -- lo dà la seduta dopo
  esito_data  DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, data)
);

ALTER TABLE stanchezza_risposte ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "stanchezza_risposte: legge le sue" ON stanchezza_risposte;
CREATE POLICY "stanchezza_risposte: legge le sue" ON stanchezza_risposte FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
REVOKE INSERT, UPDATE, DELETE ON stanchezza_risposte FROM anon, authenticated;
