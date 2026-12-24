'use client';

import { Trophy, TrendingUp } from 'lucide-react';
import { conUnita, fraseMiglioramento, fraseProssimo, LIVELLI, LIVELLO_NOME, NOTA_VIDEO, type ProgressoTest } from '@/lib/testProgressi';

/**
 * Il livello di un test e i suoi progressi (17/12): la scala Base → PRO con il pezzo fatto verso il livello dopo,
 * quanto manca, il record e il cambio dall'ultima volta. Solo il confronto con sé stesso.
 */
export function ScalaLivelli({ p }: { p: ProgressoTest }) {
  if (!p.livello) return null;
  const i = LIVELLI.indexOf(p.livello);
  const scala = LIVELLI.slice(0, LIVELLI.indexOf(p.livelloMax) + 1);
  return (
    <div>
      <div className="flex gap-1" aria-hidden>
        {scala.map((l, j) => (
          <div key={l} className="h-2 flex-1 rounded-full bg-surface-2 overflow-hidden">
            <div className="h-full rounded-full bg-forest-400" style={{ width: j < i ? '100%' : j === i ? `${Math.max(8, Math.round((p.barra ?? 0) * 100))}%` : '0%' }} />
          </div>
        ))}
      </div>
      <div className="flex mt-1">
        {scala.map((l, j) => (
          <span key={l} className={`flex-1 text-caption ${j === i ? 'font-bold text-forest-300' : j < i ? 'text-muted' : 'text-faint'}`}>{LIVELLO_NOME[l]}</span>
        ))}
      </div>
    </div>
  );
}

export default function ProgressoTestBox({ p, unita, className = '' }: { p: ProgressoTest; unita: string; className?: string }) {
  const prossimo = fraseProssimo(p, unita);
  const cambio = fraseMiglioramento(p, unita);
  return (
    <div className={`rounded-btn bg-surface-2/60 p-3 ${className}`}>
      {p.livello ? (
        <>
          <p className="text-body-sm text-muted mb-2">Il tuo livello: <span className="font-bold text-app">{LIVELLO_NOME[p.livello]}</span>{prossimo ? ` · ${prossimo}` : ''}</p>
          <ScalaLivelli p={p} />
        </>
      ) : (
        <p className="text-body-sm text-muted">Questo test non ha livelli: conta il tuo record e come cambia nel tempo.</p>
      )}
      {p.dalVideo && <p className="mt-2 text-caption text-muted">{NOTA_VIDEO}</p>}
      {p.volte > 1 && (
        <div className="mt-2.5 space-y-1">
          <p className="text-body-sm text-app flex items-center gap-1.5">
            <Trophy size={14} className="text-forest-400 shrink-0" aria-hidden />
            Il tuo record: <span className="font-semibold tabular-nums">{conUnita(p.record, unita)}</span>{p.nuovoRecord ? ' (l\'ultima volta)' : ''}
          </p>
          {cambio && (
            <p className={`text-body-sm flex items-center gap-1.5 ${p.miglioramento !== null && p.miglioramento > 0 && !p.dentroErrore ? 'text-forest-300' : 'text-muted'}`}>
              <TrendingUp size={14} className="shrink-0" aria-hidden /> {cambio}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
