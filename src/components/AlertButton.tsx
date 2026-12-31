import { Bell, BellOff, BellRing } from 'lucide-react'
import { ALERT_DIV_H, useAlerts, type AlertState } from '@/lib/alerts'
import { Info } from './ui'

const LOOK: Record<AlertState, { icon: typeof Bell; label: string; className: string }> = {
  on: { icon: BellRing, label: 'Alertes activées', className: 'border-primary bg-primary/15 font-medium text-foreground' },
  off: { icon: Bell, label: 'Activer les alertes', className: 'border-border hover:text-foreground' },
  blocked: { icon: BellOff, label: 'Alertes bloquées', className: 'border-amber-400/40 text-amber-300' },
  unsupported: { icon: BellOff, label: 'Alertes indisponibles', className: 'border-border opacity-60' },
}

const HELP: Record<AlertState, string> = {
  on: `Une notification quand un nouveau flip ou une nouvelle vente rapporte au moins ${ALERT_DIV_H} div / h, ou quand les prix ne se mettent plus à jour. Garde l’app ouverte dans un onglet. Clique pour arrêter.`,
  off: `Te prévient quand un nouveau flip ou une nouvelle vente rapporte au moins ${ALERT_DIV_H} div / h, ou quand les prix ne se mettent plus à jour. L’app doit rester ouverte dans un onglet.`,
  blocked: 'Ton navigateur bloque les notifications de ce site. Autorise-les dans les réglages du site, à gauche de l’adresse, puis recharge la page.',
  unsupported: 'Ce navigateur ne permet pas à l’app d’envoyer des notifications. Essaie sur ordinateur.',
}

export function AlertButton({ league }: { league?: string }) {
  const { state, toggle } = useAlerts(league)
  const { icon: Icon, label, className } = LOOK[state]
  return (
    <span className="flex items-center gap-1.5">
      <button
        type="button" onClick={() => void toggle()} aria-pressed={state === 'on'}
        disabled={state === 'blocked' || state === 'unsupported'}
        className={`flex items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 ${className}`}
      >
        <Icon className="h-4 w-4" aria-hidden />{label}
      </button>
      <Info>{HELP[state]}</Info>
    </span>
  )
}
