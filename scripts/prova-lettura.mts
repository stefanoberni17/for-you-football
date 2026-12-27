/**
 * Il racconto della lettura del ragazzo su cinque ragazzi finti (lib/letturaSimulazione.ts, docs/lettura-360.md).
 *   npx tsx scripts/prova-lettura.mts [--settimane 16] [--solo leo]     settimana per settimana
 *   npx tsx scripts/prova-lettura.mts --volte 60                        la media di 60 estrazioni
 */
import { RAGAZZI, simula } from '../lib/letturaSimulazione';

const opt = (n: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : undefined; };
const sett = Number(opt('--settimane') ?? 16); const solo = opt('--solo'); const volte = Number(opt('--volte') ?? 0);
if (volte) { // la stessa storia con tante estrazioni diverse: quanto è stabile
  const m = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
  for (const r of RAGAZZI) {
    const e = Array.from({ length: volte }, (_, i) => simula(r, sett, true, i + 1)); const f = Array.from({ length: volte }, (_, i) => simula(r, sett, false, i + 1));
    console.log(`${r.id} (${r.chi}): regge ${r.regge}, lavoro finale ${m(e.map((x) => x.lavoroFinale)).toFixed(2)} · meno ma più pesante ${m(e.map((x) => (x.qualita ? 100 : 0))).toFixed(0)} % · domande ${m(e.map((x) => x.domande)).toFixed(1)} · avvisi ${m(e.map((x) => x.avvisi)).toFixed(1)} · fatica massima ${m(e.map((x) => x.piccoDebito)).toFixed(2)} (uguale per tutti ${m(f.map((x) => x.piccoDebito)).toFixed(2)}) · forza ${m(e.map((x) => x.forza)).toFixed(1)} (${m(f.map((x) => x.forza)).toFixed(1)}) · scarichi anticipati o passi indietro ${m(e.map((x) => (x.decisioni.scarica ?? 0) + (x.decisioni.torna_al_retto ?? 0))).toFixed(1)}`);
  }
  process.exit(0);
}
for (const r of RAGAZZI.filter((x) => !solo || x.id === solo)) {
  const e = simula(r, sett); const f = simula(r, sett, false);
  console.log(`\n### ${r.id}: ${r.chi}`); console.log(e.righe.join('\n'));
  console.log(`= domande ${e.domande}, prove ${JSON.stringify(e.prove)}, avvisi ${e.avvisi}, lavoro finale ${e.lavoroFinale.toFixed(2)}, fatica massima ${e.piccoDebito.toFixed(2)}, forza ${e.forza.toFixed(1)} · con lo stesso +10 % per tutti: fatica massima ${f.piccoDebito.toFixed(2)}, forza ${f.forza.toFixed(1)}`);
}
