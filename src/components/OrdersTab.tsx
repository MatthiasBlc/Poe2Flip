import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteOrder, fetchOrders } from '@/api/client'
import type { Order } from '@/api/client'
import { formatPct, formatQty, formatRate } from '@/lib/format'
import { ItemLink } from '@/lib/icons'
import { Note, Table, Td, Th } from './ui'

/** Écart entre le prix obtenu et la moyenne du marché ; positif = mieux que la moyenne. */
function versusMarket(o: Order): number | null {
  if (!o.refRate) return null
  const got = o.hubQty / o.itemQty
  return o.side === 'sell' ? got / o.refRate - 1 : o.refRate / got - 1
}

export function OrdersTab({ league }: { league: string }) {
  const queryClient = useQueryClient()
  const { data: orders = [], error } = useQuery({
    queryKey: ['orders', league], queryFn: () => fetchOrders(league),
  })
  const remove = useMutation({
    mutationFn: deleteOrder,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  })
  const gaps = orders.map(versusMarket).filter((g): g is number => g !== null).sort((a, b) => a - b)
  const mid = Math.floor(gaps.length / 2)
  const median = gaps.length === 0 ? null : gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2

  return (
    <div className="flex flex-col gap-4">
      <Note>
        Tes ordres réellement passés, à noter depuis la fiche d’un objet. Ils montrent si tu obtiens vraiment les prix affichés.
      </Note>
      {error && <p role="alert" className="text-sm text-red-400">{error.message}</p>}
      {median !== null && (
        <p className="text-sm">
          Prix obtenu par rapport à la moyenne du marché : <strong>{formatPct(median)}</strong> en médiane sur {gaps.length} ordre(s).
        </p>
      )}
      {orders.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun ordre noté. Ouvre un objet dans Vendre ou Acheter pour en ajouter un.</p>
      ) : (
        <Table head={<><Th>Date</Th><Th>Sens</Th><Th>Objet</Th><Th>Prix obtenu</Th><Th right>Contre le marché</Th><Th right>Taxe</Th><Th /></>}>
          {orders.map((o) => {
            const gap = versusMarket(o)
            return (
              <tr key={o.id} className="border-t border-border/50">
                <Td>{new Date(o.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</Td>
                <Td>{o.side === 'sell' ? 'Vente' : 'Achat'}</Td>
                <Td>{o.itemQty} × <ItemLink name={o.item}>{o.item}</ItemLink></Td>
                <Td>{formatRate(o.hubQty / o.itemQty, o.hub)}</Td>
                <Td right>{gap === null ? 'inconnu' : formatPct(gap)}</Td>
                <Td right>{o.gold == null ? 'non notée' : `${formatQty(o.gold)} or`}</Td>
                <Td right>
                  <button className="text-muted-foreground underline hover:text-foreground" disabled={remove.isPending} onClick={() => remove.mutate(o.id)}>
                    Supprimer
                  </button>
                </Td>
              </tr>
            )
          })}
        </Table>
      )}
    </div>
  )
}
