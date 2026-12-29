const fr = (n: number, digits: number) =>
  n.toLocaleString('fr-FR', { maximumSignificantDigits: digits })

export const formatQty = (n: number) => (n >= 1000 ? Math.round(n).toLocaleString('fr-FR') : fr(n, 3))
/** Très gros montants : « 6,5 M ». */
export const formatBig = (n: number) =>
  n.toLocaleString('fr-FR', { notation: 'compact', maximumSignificantDigits: 2 })
export const formatPct = (x: number) =>
  `${Math.round(x * 100) >= 0 ? '+' : '−'}${Math.abs(x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} %`
/** Part d'un tout, sans signe : « 27 % », « 0,4 % », « < 0,1 % ». */
export const formatShare = (x: number) => x > 0 && x < 0.001 ? '< 0,1 %' : `${(x * 100).toLocaleString('fr-FR', { maximumSignificantDigits: 2 })} %`
/** Fréquence lisible : « 1 sur 320 ». */
export const oneIn = (share: number) => `1 sur ${(1 / share).toLocaleString('fr-FR', { maximumSignificantDigits: 2 })}`

export const shortHub = (hub: string) => hub.replace(' Orb', '')

/** Prix de troc lisible : « 12,3 Exalted pièce » ou « 3,1 objets pour 1 Divine ». */
export const formatRate = (rate: number, hub: string) =>
  rate >= 1 ? `${fr(rate, 3)} ${shortHub(hub)} pièce` : `${fr(1 / rate, 3)} pour 1 ${shortHub(hub)}`
