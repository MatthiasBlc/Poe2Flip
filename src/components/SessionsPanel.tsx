import { useMutation, useQueryClient } from '@tanstack/react-query'
import { deleteSession, type FarmSession, type ItemValue } from '@/api/client'
import { formatMinutes, netDiv, summarize } from '@/lib/sessions'
import { Price } from './Price'
import { SessionForm } from './SessionForm'
import { Note, Table, Td, Th } from './ui'

/** En dessous, un seul gros drop suffit à fausser la moyenne. */
const MIN_MINUTES = 300

export function SessionsPanel({ league, contents, items, sessions, error }: {
  league: string; contents: string[]; items: ItemValue[]; sessions: FarmSession[]; error: Error | null
}) {
  const queryClient = useQueryClient()
  const remove = useMutation({
    mutationFn: deleteSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sessions'] }),
  })
  const results = summarize(sessions)

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Mes sessions</h2>
      <Note>
        Ton gain réel par heure. Les objets sont comptés à leur valeur échangée au moment de la saisie, avant la taxe
        en or.
      </Note>
      <SessionForm key={league} league={league} contents={contents} items={items} />
      {error && <p role="alert" className="text-sm text-red-400">{error.message}</p>}
      {remove.error && <p role="alert" className="text-sm text-red-400">{remove.error.message}</p>}
      {results.length > 0 && (
        <Table head={<><Th>Contenu</Th><Th right>Sessions</Th><Th right>Durée totale</Th><Th right>Gain net par heure</Th><Th>Fiabilité</Th></>}>
          {results.map((r) => (
            <tr key={r.content} className="border-t border-border/50">
              <Td><span className="font-medium">{r.content}</span></Td>
              <Td right>{r.count}</Td>
              <Td right>{formatMinutes(r.minutes)}</Td>
              <Td right><Price div={r.perHour} /></Td>
              <Td>{r.minutes < MIN_MINUTES ? <span className="text-amber-400">moins de 5 h notées, à confirmer</span> : '5 h ou plus'}</Td>
            </tr>
          ))}
        </Table>
      )}
      {sessions.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Détail des sessions ({sessions.length})</summary>
          <div className="mt-3">
            <Table head={<><Th>Date</Th><Th>Contenu</Th><Th right>Durée</Th><Th>Objets</Th><Th right>Gain net</Th><Th /></>}>
              {sessions.map((s) => (
                <tr key={s.id} className="border-t border-border/50 align-top">
                  <Td>{new Date(s.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</Td>
                  <Td>{s.content}</Td>
                  <Td right>{formatMinutes(s.minutes)}</Td>
                  <Td>
                    {[
                      ...s.items.map((i) => `${i.qty < 0 ? 'consommé : ' : ''}${Math.abs(i.qty)} × ${i.name}`),
                      ...(s.extraDiv > 0 ? [`autres ventes : ${s.extraDiv.toLocaleString('fr-FR')} div`] : []),
                    ].join(', ') || 'rien'}
                  </Td>
                  <Td right><Price div={netDiv(s)} /></Td>
                  <Td right>
                    <button type="button" className="text-muted-foreground underline hover:text-foreground" disabled={remove.isPending} onClick={() => remove.mutate(s.id)}>
                      Supprimer
                    </button>
                  </Td>
                </tr>
              ))}
            </Table>
          </div>
        </details>
      )}
    </section>
  )
}
