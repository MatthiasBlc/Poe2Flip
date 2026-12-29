import { LeaguePicker } from './components/LeaguePicker'
import { FlipTable } from './components/FlipTable'

export default function App() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto max-w-screen-2xl px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 ring-1 ring-amber-500/50">
              <span className="text-amber-400 font-bold text-sm">⚡</span>
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">PoE2 Flip Finder</h1>
              <p className="text-xs text-muted-foreground leading-none">Arbitrage opportunities from poe.ninja</p>
            </div>
          </div>
          <LeaguePicker />
        </div>
      </header>

      <main className="mx-auto max-w-screen-2xl px-6 py-6">
        <FlipTable />
      </main>
    </div>
  )
}
