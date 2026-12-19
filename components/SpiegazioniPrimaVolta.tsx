'use client';

import { AVVISO_NON_MEDICO } from '@/lib/battito';
import { Button, Card } from '@/components/ui';

/**
 * Le spiegazioni della prima volta (19/12, Ste: «la prima volta spiegare come mai si fa il check-in e come verrà
 * utilizzato»; «del battito, la prima volta, una spiegazione di come verrà usato, abbastanza breve»).
 * Dicono solo quello che l'app fa davvero: il planner il battito non lo usa ancora.
 */

export const RIGHE_CHECKIN = [
  'Venti secondi al mattino: corpo, sonno, recupero, testa e quanto sei stato presente ieri.',
  'In «I tuoi dati» vedi come cambiano nelle settimane: è il confronto con te stesso, non un voto.',
  'Il Coach lo legge per capire come arrivi alla giornata e parlarti di quello.',
  'Nel Corpo regola le sedute: se sei scarico la seduta di oggi può essere più leggera, e se sei stanco da giorni la settimana si abbassa.',
  'Dal secondo giorno partiamo dai voti dell\'ultima volta: cambi solo quello che è diverso.',
] as const;

export const RIGHE_BATTITO = [
  'Misuri il battito a riposo e la variabilità: quanto cambia il tempo tra un battito e l\'altro.',
  'Conta l\'andamento, non il numero di un giorno: dopo una settimana di mattine ogni misura si confronta con il tuo solito.',
  'Se resta sotto il tuo solito per più mattine, spesso il corpo non ha ancora recuperato: lo vedi nella card Recupero del Corpo e il Coach te lo può far notare.',
  'Misuralo al mattino, sempre alla stessa ora, fermo, respirando normale.',
  'Le immagini della fotocamera restano sul telefono: si salvano solo i numeri.',
] as const;

function Elenco({ righe }: { righe: readonly string[] }) {
  return (
    <ul className="space-y-1.5">
      {righe.map((r) => <li key={r} className="text-body-sm text-app leading-snug flex gap-2"><span aria-hidden className="text-forest-400">·</span><span>{r}</span></li>)}
    </ul>
  );
}

export function SpiegazioneCheckin({ onCapito }: { onCapito: () => void }) {
  return (
    <Card variant="accent" padding="sm">
      <p className="text-body font-semibold text-app mb-2">Perché il check-in</p>
      <Elenco righe={RIGHE_CHECKIN} />
      <Button variant="ghost" size="sm" onClick={onCapito} className="mt-1 -ml-3">Capito</Button>
    </Card>
  );
}

export function SpiegazioneBattito({ onCapito, conBottone = true }: { onCapito?: () => void; conBottone?: boolean }) {
  return (
    <div className="space-y-3">
      <p className="text-body font-semibold text-app">Come si usa il battito</p>
      <Elenco righe={RIGHE_BATTITO} />
      <p className="text-caption text-faint">{AVVISO_NON_MEDICO}</p>
      {conBottone && onCapito && <Button fullWidth onClick={onCapito}>Ho capito, misura</Button>}
    </div>
  );
}

const CHIAVE_CHECKIN = 'checkin.spiegato';
const CHIAVE_BATTITO = 'battito.spiegato';
export function giaSpiegato(cosa: 'checkin' | 'battito'): boolean {
  try { return localStorage.getItem(cosa === 'checkin' ? CHIAVE_CHECKIN : CHIAVE_BATTITO) === '1'; } catch { return false; }
}
export function segnaSpiegato(cosa: 'checkin' | 'battito'): void {
  try { localStorage.setItem(cosa === 'checkin' ? CHIAVE_CHECKIN : CHIAVE_BATTITO, '1'); } catch { /* no-op */ }
}
