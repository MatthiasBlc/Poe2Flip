import { useState, useRef } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { CURRENCY_EXCHANGE_TYPES, CATEGORY_LABELS } from '@/api/ninja'
import type { ConfidenceFilter } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

export function FilterBar() {
  const {
    minProfitPercent, setMinProfitPercent,
    minVolume, setMinVolume,
    categories, toggleCategory, selectAllCategories, clearAllCategories,
    confidenceFilter, setConfidenceFilter,
  } = useAppStore()

  const allSelected = categories.length === CURRENCY_EXCHANGE_TYPES.length

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  function startEdit() {
    setDraft(String(minProfitPercent))
    setEditing(true)
    // Focus after render
    requestAnimationFrame(() => inputRef.current?.select())
  }

  function commitEdit() {
    const v = parseFloat(draft)
    if (!isNaN(v)) setMinProfitPercent(Math.min(50, Math.max(0, v)))
    setEditing(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card px-4 py-3">
      {/* Min profit % slider */}
      <div className="flex items-center gap-3">
        <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
          Min profit
        </label>
        <input
          type="range"
          min={0}
          max={50}
          step={0.1}
          value={minProfitPercent}
          onChange={(e) => setMinProfitPercent(Number(e.target.value))}
          className="w-24 accent-amber-500"
        />
        {editing ? (
          <input
            ref={inputRef}
            type="number"
            min={0}
            max={50}
            step={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') setEditing(false) }}
            className="w-14 rounded border border-amber-500/50 bg-secondary px-1.5 py-0.5 text-xs font-semibold text-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
            autoFocus
          />
        ) : (
          <button
            onClick={startEdit}
            title="Click to type a value"
            className="w-14 text-left text-xs font-semibold text-amber-400 hover:underline cursor-text"
          >
            {minProfitPercent}%
          </button>
        )}
      </div>

      <div className="h-4 w-px bg-border" />

      {/* Min volume */}
      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
          Min volume
        </label>
        <input
          type="number"
          min={0}
          step={10}
          value={minVolume}
          onChange={(e) => setMinVolume(Number(e.target.value))}
          className="w-20 rounded-md border border-border bg-secondary px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>

      <div className="h-4 w-px bg-border" />

      {/* Category checkboxes — generated from CURRENCY_EXCHANGE_TYPES */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-xs font-medium text-muted-foreground">Category</span>
        <button
          onClick={allSelected ? clearAllCategories : selectAllCategories}
          className="text-xs text-amber-400 hover:text-amber-300 underline underline-offset-2"
        >
          {allSelected ? 'Tout décocher' : 'Tout cocher'}
        </button>
        {CURRENCY_EXCHANGE_TYPES.map((cat) => (
          <label key={cat} className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={categories.includes(cat)}
              onChange={() => toggleCategory(cat)}
              className="accent-amber-500 h-3.5 w-3.5"
            />
            <span className="text-xs text-foreground">{CATEGORY_LABELS[cat]}</span>
          </label>
        ))}
      </div>

      <div className="h-4 w-px bg-border" />

      {/* Confidence filter */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Confidence</span>
        {(
          [
            { value: 'all', label: 'All' },
            { value: 'high-medium', label: 'Med+' },
            { value: 'high', label: 'High' },
          ] as Array<{ value: ConfidenceFilter; label: string }>
        ).map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setConfidenceFilter(value)}
            className={cn(
              'rounded-md px-2 py-0.5 text-xs font-medium transition-colors',
              confidenceFilter === value
                ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/50'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary',
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
