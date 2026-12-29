import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { addOrder } from '@/api/client'
import type { Venue } from '@/api/client'
import { shortHub } from '@/lib/format'
import { field } from './ui'

/** Saisie d'un ordre réellement exécuté en jeu, pour mesurer le prix obtenu. */
export function OrderForm({ venue, league }: { venue: Venue; league: string }) {
  const [hubId, setHubId] = useState(venue.bestHubId)
  const [itemQty, setItemQty] = useState('')
  const [hubQty, setHubQty] = useState('')
  const [gold, setGold] = useState('')
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: addOrder,
    onSuccess: () => {
      setItemQty(''); setHubQty(''); setGold('')
      return queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
  })
  const sell = venue.side === 'sell'

  return (
    <form
      className="flex flex-wrap items-end gap-3 text-sm text-muted-foreground"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate({
          league, side: venue.side, itemId: venue.itemId, hubId,
          itemQty: Number(itemQty), hubQty: Number(hubQty), gold: gold === '' ? null : Number(gold),
          refRate: venue.options.find((o) => o.hubId === hubId)?.rate ?? null,
        })
      }}
    >
      <label className="flex flex-col gap-1">
        {sell ? 'Objets vendus' : 'Objets achetés'}
        <input required type="number" min={1} className={`${field} w-28`} value={itemQty} onChange={(e) => setItemQty(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        {sell ? 'Devise reçue' : 'Devise payée'}
        <span className="flex gap-2">
          <input required type="number" min={1} className={`${field} w-28`} value={hubQty} onChange={(e) => setHubQty(e.target.value)} />
          <select aria-label="Devise" className={field} value={hubId} onChange={(e) => setHubId(Number(e.target.value))}>
            {venue.options.map((o) => <option key={o.hubId} value={o.hubId}>{shortHub(o.hub)}</option>)}
          </select>
        </span>
      </label>
      <label className="flex flex-col gap-1">
        Taxe en or (facultatif)
        <input type="number" min={0} className={`${field} w-32`} value={gold} onChange={(e) => setGold(e.target.value)} />
      </label>
      <button disabled={save.isPending} className="rounded-md bg-primary px-4 py-1.5 font-medium text-primary-foreground disabled:opacity-50">
        Noter cet ordre
      </button>
      {save.isSuccess && <span role="status">Ordre noté.</span>}
      {save.isError && <span role="alert" className="text-red-400">{save.error.message}</span>}
    </form>
  )
}
