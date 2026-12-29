import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { addSession, type ItemValue } from '@/api/client'
import { ItemIcon } from '@/lib/icons'
import { Price } from './Price'
import { field } from './ui'

interface Line { item: ItemValue; qty: number }

/** Saisie d'une session de farm : contenu, durée, butin et objets consommés. */
export function SessionForm({ league, contents, items }: { league: string; contents: string[]; items: ItemValue[] }) {
  const [content, setContent] = useState('')
  const [minutes, setMinutes] = useState('')
  const [extra, setExtra] = useState('')
  const [lines, setLines] = useState<Line[]>([])
  const [name, setName] = useState('')
  const [qty, setQty] = useState('1')
  const [spent, setSpent] = useState(false)
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: addSession,
    onSuccess: () => {
      setMinutes(''); setExtra(''); setLines([])
      return queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })

  const found = items.find((i) => i.name.toLowerCase() === name.trim().toLowerCase())
  const count = Number(qty)
  const canAdd = !!found && Number.isInteger(count) && count > 0
  const add = () => {
    if (!found || !canAdd) return
    setLines([...lines, { item: found, qty: spent ? -count : count }])
    setName(''); setQty('1')
  }
  const total = Number(extra || 0) + lines.reduce((sum, l) => sum + l.qty * l.item.div, 0)

  return (
    <form
      className="flex flex-col gap-4 text-sm text-muted-foreground"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate({
          league, content, minutes: Number(minutes), extraDiv: Number(extra || 0),
          items: lines.map((l) => ({ itemId: l.item.id, qty: l.qty })),
        })
      }}
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          Contenu
          <select required className={field} value={content} onChange={(e) => setContent(e.target.value)}>
            <option value="" disabled>Choisir…</option>
            {contents.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Durée (minutes)
          <input required type="number" min={1} max={1440} className={`${field} w-32`} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          Uniques et autres ventes (divines)
          <input type="number" min={0} step="any" className={`${field} w-52`} value={extra} onChange={(e) => setExtra(e.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          Type
          <select className={field} value={spent ? 'spent' : 'loot'} onChange={(e) => setSpent(e.target.value === 'spent')}>
            <option value="loot">Butin obtenu</option>
            <option value="spent">Objet consommé</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Objet
          <input
            list="objets-echanges" className={`${field} w-72`} placeholder="Nom en anglais" value={name}
            onChange={(e) => setName(e.target.value)}
            // Entrée ajoute l'objet au lieu d'enregistrer toute la session.
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
          />
        </label>
        <datalist id="objets-echanges">{items.map((i) => <option key={i.id} value={i.name} />)}</datalist>
        <label className="flex flex-col gap-1">
          Quantité
          <input
            type="number" min={1} className={`${field} w-24`} value={qty} onChange={(e) => setQty(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
          />
        </label>
        <button type="button" disabled={!canAdd} onClick={add} className="rounded-md border border-border px-4 py-1.5 font-medium text-foreground disabled:opacity-50">
          Ajouter l’objet
        </button>
      </div>
      {lines.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {lines.map((l, i) => (
            <li key={i} className="flex items-center gap-2 rounded-md border border-border bg-secondary/50 px-2 py-1 text-foreground">
              <ItemIcon name={l.item.name} size={22} />
              {l.qty < 0 && <span className="text-muted-foreground">Consommé :</span>}
              {Math.abs(l.qty)} × {l.item.name}
              <button type="button" aria-label={`Retirer ${l.item.name}`} onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={save.isPending} className="rounded-md bg-primary px-4 py-1.5 font-medium text-primary-foreground disabled:opacity-50">
          Noter la session
        </button>
        {(lines.length > 0 || total > 0) && <span>Total net : <span className="font-semibold text-foreground"><Price div={total} inline /></span></span>}
        {save.isSuccess && <span role="status">Session notée.</span>}
        {save.isError && <span role="alert" className="text-red-400">{save.error.message}</span>}
      </div>
    </form>
  )
}
