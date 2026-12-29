import type { Content } from '@/lib/contents'
import { BOSS_DATE, BOSS_SOURCES, type BossChoice } from '@/lib/bossRuns'
import { formatQty, formatShare } from '@/lib/format'
import { ItemName } from '@/lib/icons'
import { Price } from './Price'
import { Note, Table, Td, Th } from './ui'

/** Réponse courte pour la carte d'un contenu ; null si rien ne permet de trancher. */
export function bossAnswer(b: BossChoice): string | null {
  if (b.included) return 'Boss compris dans le contenu'
  if (b.side === null) return null
  const answer = { contenu: 'Le contenu', boss: 'Le boss', serré: 'Trop serré' }[b.side]
  return b.side === 'serré' ? answer : `${answer}${b.basis === 'butin' ? ' d’après le butin' : ''}, confiance ${b.confidence}`
}

const rate = (div: number) => `${Math.round(div)} div / h`

export function BossTable({ contents }: { contents: Content[] }) {
  const shares = contents.flatMap((c) => (c.bosses.loot ? [{ c, loot: c.bosses.loot }] : [])).sort((a, b) => b.loot.share - a.loot.share)
  const rows = contents.flatMap((c) => c.bosses.runs.map((run, i) => ({ c, run, first: i === 0 })))
  if (rows.length === 0 && shares.length === 0) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Contenu ou boss ?</h2>
      <Note>
        Espérance de butin : rareté estimée × prix échangé, sur 7 jours, des objets propres aux boss contre ceux du butin
        général. Elle dit d’où vient la valeur, sans compter ni le temps passé, ni l’entrée du boss, ni les uniques.
      </Note>
      <Table head={<><Th>Contenu</Th><Th right>Part des boss</Th><Th right>Objet de boss moyen</Th><Th right>Objet général moyen</Th><Th>Mieux vaut</Th></>}>
        {shares.map(({ c, loot }) => (
          <tr key={c.name} className="border-t border-border/50">
            <Td><span className="font-medium">{c.name}</span></Td>
            <Td right>{formatShare(loot.share)}</Td>
            <Td right>{formatQty(loot.boss)} div</Td>
            <Td right>{formatQty(loot.general)} div</Td>
            <Td>{bossAnswer(c.bosses) ?? 'impossible à dire'}</Td>
          </tr>
        ))}
      </Table>
      {rows.length > 0 && <><Note>
        Gain d’un boss dont tu achètes l’entrée, aux prix échangés et sans compter les uniques. Taux de drop et durées
        estimés par des joueurs ({BOSS_SOURCES.map((s, i) => (
          <span key={s.url}>{i > 0 && ', '}<a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{s.name}</a></span>
        ))}), relevés le {new Date(BOSS_DATE).toLocaleDateString('fr-FR')} et non vérifiés ici.
      </Note>
      <Table head={<><Th>Contenu</Th><Th right>Gain du contenu</Th><Th>Boss</Th><Th>Entrée</Th><Th right>Gain du boss</Th><Th right>Fourchette</Th><Th>Plus gros drop rare</Th></>}>
        {rows.map(({ c, run, first }) => (
          <tr key={run.boss} className="border-t border-border/50">
            <Td>{first && <span className="font-medium">{c.name}</span>}</Td>
            <Td right>{first && (c.perHour === null ? 'non mesuré' : rate(c.perHour))}</Td>
            <Td><a href={run.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-primary">{run.boss}</a></Td>
            <Td>{run.entry.qty > 1 && `${run.entry.qty} × `}<ItemName name={run.entry.name} /> <span className="text-muted-foreground"><Price div={run.entry.div} inline /></span></Td>
            <Td right>{rate(run.perHour)}</Td>
            <Td right>{Math.round(run.low)} à {Math.round(run.high)}</Td>
            <Td>{run.rare ? `${run.rare.name} (${formatShare(run.rare.chance)}) ; sans lui ${rate(run.rare.perHour)}` : '—'}</Td>
          </tr>
        ))}
      </Table></>}
    </section>
  )
}
