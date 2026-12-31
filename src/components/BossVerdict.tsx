import type { Content } from '@/lib/contents'
import { BOSS_DATE, BOSS_SOURCES, type BossChoice } from '@/lib/bossRuns'
import { formatQty, formatShare } from '@/lib/format'
import { ItemName } from '@/lib/icons'
import { Price } from './Price'
import { Info, Missing, ShareBar, Table, Td, Th } from './ui'

const NAME = { contenu: 'Le contenu', boss: 'Le boss' }
const WHY = {
  sure: 'Gains par heure connus des deux côtés : le même gagne aussi avec des hypothèses défavorables.',
  heure: 'Gains par heure connus des deux côtés, mais le résultat peut basculer.',
  butin: 'Il manque des gains par heure : seule la valeur du butin est comparée, sans le temps passé.',
}

/** Réponse courte, pour la fiche d'un contenu et le tableau de détail. */
export function BossAnswer({ bosses: b }: { bosses: BossChoice }) {
  if (b.included) return <span title={`${b.included} termine le contenu : les deux se font ensemble.`}>Boss compris</span>
  if (b.side === null) return <Missing>impossible à dire</Missing>
  if (b.side === 'serré') return <span>Trop serré</span>
  const sure = b.confidence !== 'faible'
  return (
    <span className="whitespace-nowrap" title={WHY[sure ? 'sure' : b.basis!]}>
      {sure ? NAME[b.side] : `Plutôt ${NAME[b.side].toLowerCase()}`},{' '}
      <span className={sure ? 'text-emerald-300' : 'text-amber-300'}>{sure ? 'assez sûr' : 'à confirmer'}</span>
    </span>
  )
}

const PerHour = ({ div }: { div: number }) => (
  <span className={`font-bold ${div < 0 ? 'text-red-300' : 'text-rose-300'}`}>{Math.round(div)} div / h</span>
)

export function BossTable({ contents }: { contents: Content[] }) {
  const rows = contents.filter((c) => c.bosses.side !== null)
  const runs = contents.flatMap((c) => c.bosses.runs.map((run) => ({ content: c.name, run }))).sort((a, b) => b.run.perHour - a.run.perHour)
  if (rows.length === 0) return null
  return (
    <section className="mt-4 flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        Contenu ou boss ?
        <Info>Les gains par heure décident quand ils sont connus des deux côtés. Sinon, c’est la part des boss dans le butin, qui ignore le temps passé : la réponse reste toujours « à confirmer ».</Info>
      </h2>
      <Table
        head={<>
          <Th>Contenu</Th><Th>Mieux vaut</Th><Th right>Gain du contenu</Th><Th right>Gain du meilleur boss</Th>
          <Th right info="Rareté estimée × prix payé, sur 7 jours : objets propres aux boss contre tout le butin du contenu. Sans les uniques ni le prix d’entrée des boss.">Part des boss dans le butin</Th>
          <Th right>Objet de boss moyen</Th><Th right>Autre objet moyen</Th>
        </>}
      >
        {rows.map(({ name, perHour, bosses: b }) => (
          <tr key={name} className="border-t border-border/50">
            <Td><span className="font-semibold">{name}</span></Td>
            <Td><span className="font-semibold"><BossAnswer bosses={b} /></span></Td>
            <Td right>{perHour === null ? <Missing>non mesuré</Missing> : <PerHour div={perHour} />}</Td>
            <Td right>{b.runs[0] ? <PerHour div={b.runs[0].perHour} /> : <Missing>non chiffré</Missing>}</Td>
            <Td right>{b.loot ? <ShareBar share={b.loot.share} label={formatShare(b.loot.share)} /> : <Missing />}</Td>
            <Td right>{b.loot ? `${formatQty(b.loot.boss)} div` : <Missing />}</Td>
            <Td right>{b.loot ? `${formatQty(b.loot.general)} div` : <Missing />}</Td>
          </tr>
        ))}
      </Table>
      {runs.length > 0 && <>
        <h3 className="mt-2 flex flex-wrap items-center gap-2 font-bold">
          Gain de chaque boss
          <Info>Entrée achetée, aux prix payés, sans compter les uniques. Taux de drop et durées estimés par des joueurs, relevés le {new Date(BOSS_DATE).toLocaleDateString('fr-FR')} et non vérifiés ici.</Info>
          <span className="ml-auto flex gap-3 text-sm font-normal">
            {BOSS_SOURCES.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">Source {s.name}</a>)}
          </span>
        </h3>
        <Table
          head={<>
            <Th>Boss</Th><Th>Contenu</Th><Th right>Gain estimé</Th>
            <Th right info="En changeant une seule hypothèse à la fois : prix d’un autre jour, combats plus lents, sans le plus gros drop rare, ou avec les uniques au prix demandé.">Fourchette</Th>
            <Th>Entrée</Th><Th info="Drop de moins de 10 % qui pèse le plus dans le gain, avec sa chance de tomber.">Plus gros drop rare</Th><Th right>Gain sans lui</Th>
          </>}
        >
          {runs.map(({ content, run }) => (
            <tr key={run.boss} className="border-t border-border/50">
              <Td><a href={run.url} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2 hover:text-primary">{run.boss}</a></Td>
              <Td>{content}</Td>
              <Td right><PerHour div={run.perHour} /></Td>
              <Td right>{Math.round(run.low)} à {Math.round(run.high)}</Td>
              <Td><span className="flex items-center gap-2 whitespace-nowrap">{run.entry.qty > 1 && `${run.entry.qty} ×`}<ItemName name={run.entry.name} /><Price div={run.entry.div} inline /></span></Td>
              <Td>{run.rare ? <span className="whitespace-nowrap">{run.rare.name} ({formatShare(run.rare.chance)})</span> : <Missing>aucun</Missing>}</Td>
              <Td right>{run.rare ? <PerHour div={run.rare.perHour} /> : <Missing />}</Td>
            </tr>
          ))}
        </Table>
      </>}
    </section>
  )
}
