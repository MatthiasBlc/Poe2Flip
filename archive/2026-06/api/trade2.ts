import axios from 'axios'

// Official PoE2 trade API (pathofexile.com/api/trade2), proxied via vite.
// Unlike poe.ninja consensus prices, this returns REAL live listings:
// seller, stock, exact ratio, online status. Verified 2026-06-10.
//
// Rate limit policy "trade-exchange-request-limit" (per IP):
//   5 req / 15s, 10 req / 90s, 30 req / 300s
// Violations escalate to 60s/300s/1800s timeouts, so we self-throttle
// one notch under each rule.
const BASE = '/trade2-api'

export interface Trade2StaticEntry {
  id: string
  text: string
  image?: string
}

interface Trade2StaticCategory {
  id: string
  label: string
  entries: Trade2StaticEntry[]
}

/** Map of lowercase item name → trade2 static entry (e.g. "divine orb" → { id: "divine" }). */
export async function fetchTrade2StaticMap(): Promise<Map<string, Trade2StaticEntry>> {
  const { data } = await axios.get<{ result: Trade2StaticCategory[] }>(
    `${BASE}/api/trade2/data/static`,
  )
  const map = new Map<string, Trade2StaticEntry>()
  for (const cat of data.result ?? []) {
    for (const entry of cat.entries) {
      map.set(entry.text.toLowerCase(), entry)
    }
  }
  return map
}

interface Trade2Offer {
  exchange: { currency: string; amount: number; whisper: string }
  item: { currency: string; amount: number; stock: number; id: string; whisper: string }
}

interface Trade2Listing {
  indexed: string
  account: {
    name: string
    online: { league: string; status?: string } | null
    lastCharacterName: string
  }
  offers: Trade2Offer[]
  whisper: string
}

interface Trade2ExchangeResponse {
  id: string
  result: Record<string, { id: string; listing: Trade2Listing }>
  total: number
}

export interface ExchangeOffer {
  sellerName: string
  status: 'online' | 'afk' | 'offline'
  /** Currency we pay (our "have"). */
  payCurrency: string
  payAmount: number
  /** Currency we receive (our "want"). */
  getCurrency: string
  getAmount: number
  /** Stock the seller holds, in units of the received currency. */
  stock: number
  /** payAmount / getAmount — what we pay per 1 unit received. */
  unitPrice: number
  /** Ready-to-send whisper message for this offer. */
  whisper: string
  indexedAt: string
}

class RateLimiter {
  private sent: number[] = []
  // One notch under the server's 5:15 / 10:90 / 30:300 policy.
  private rules = [
    { max: 4, windowMs: 15_000 },
    { max: 9, windowMs: 90_000 },
    { max: 28, windowMs: 300_000 },
  ]

  async acquire(): Promise<void> {
    for (;;) {
      const now = Date.now()
      this.sent = this.sent.filter((t) => now - t < 300_000)
      let wait = 0
      for (const rule of this.rules) {
        const inWindow = this.sent.filter((t) => now - t < rule.windowMs)
        if (inWindow.length >= rule.max) {
          wait = Math.max(wait, inWindow[0] + rule.windowMs - now)
        }
      }
      if (wait <= 0) break
      await new Promise((r) => setTimeout(r, wait + 100))
    }
    this.sent.push(Date.now())
  }
}

export const trade2Limiter = new RateLimiter()

function parseStatus(account: Trade2Listing['account']): ExchangeOffer['status'] {
  if (!account.online) return 'offline'
  return account.online.status === 'afk' ? 'afk' : 'online'
}

function buildWhisper(listing: Trade2Listing, offer: Trade2Offer): string {
  return listing.whisper
    .replace('{0}', offer.item.whisper.replace('{0}', String(offer.item.amount)))
    .replace('{1}', offer.exchange.whisper.replace('{0}', String(offer.exchange.amount)))
}

/**
 * Fetch live bulk-exchange offers where we pay `have` and receive `want`.
 * Returns offers sorted by unitPrice ascending (best price first).
 * Throttled through trade2Limiter — callers can issue requests freely.
 */
export async function fetchExchangeOffers(
  league: string,
  have: string,
  want: string,
): Promise<ExchangeOffer[]> {
  await trade2Limiter.acquire()

  const { data } = await axios.post<Trade2ExchangeResponse>(
    `${BASE}/api/trade2/exchange/poe2/${encodeURIComponent(league)}`,
    {
      query: { status: { option: 'online' }, have: [have], want: [want] },
      sort: { have: 'asc' },
      engine: 'new',
    },
  )

  const offers: ExchangeOffer[] = []
  for (const entry of Object.values(data.result ?? {})) {
    const listing = entry.listing
    for (const offer of listing.offers ?? []) {
      if (offer.exchange.amount <= 0 || offer.item.amount <= 0) continue
      offers.push({
        sellerName: listing.account.lastCharacterName || listing.account.name,
        status: parseStatus(listing.account),
        payCurrency: offer.exchange.currency,
        payAmount: offer.exchange.amount,
        getCurrency: offer.item.currency,
        getAmount: offer.item.amount,
        stock: offer.item.stock,
        unitPrice: offer.exchange.amount / offer.item.amount,
        whisper: buildWhisper(listing, offer),
        indexedAt: listing.indexed,
      })
    }
  }

  return offers.sort((a, b) => a.unitPrice - b.unitPrice)
}
