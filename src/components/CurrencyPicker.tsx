import { useDisplay } from '@/lib/display'
import { ItemIcon } from '@/lib/icons'
import { shortHub } from '@/lib/format'

export function CurrencyPicker() {
  const { all, shown, toggle } = useDisplay()
  return (
    <div role="group" aria-label="Devises d’affichage" className="flex overflow-hidden rounded-md border border-border">
      {all.map((c) => {
        const on = shown.some((s) => s.name === c.name)
        return (
          <button
            key={c.name} type="button" aria-pressed={on} onClick={() => toggle(c.name)}
            title={on ? 'Masquer cette devise' : 'Afficher les prix dans cette devise'}
            className={`flex items-center gap-1.5 px-3 py-1.5 ${on ? 'bg-primary/15 font-medium text-foreground' : 'opacity-50 hover:opacity-100'}`}
          >
            <ItemIcon name={c.name} size={20} />{shortHub(c.name)}
          </button>
        )
      })}
    </div>
  )
}
