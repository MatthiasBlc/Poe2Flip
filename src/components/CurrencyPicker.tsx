import { useDisplay } from '@/lib/display'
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
            className={`px-3 py-1.5 ${on ? 'bg-primary font-medium text-primary-foreground' : 'bg-secondary hover:text-foreground'}`}
          >
            {shortHub(c.name)}
          </button>
        )
      })}
    </div>
  )
}
