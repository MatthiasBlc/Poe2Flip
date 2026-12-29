import { useQuery } from '@tanstack/react-query'
import { fetchLeagues, DEFAULT_LEAGUE } from '@/api/ninja'
import { useAppStore } from '@/store/useAppStore'

export function LeaguePicker() {
  const { league, setLeague } = useAppStore()

  const { data: leagues } = useQuery({
    queryKey: ['ninja-leagues'],
    queryFn: fetchLeagues,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  })

  const leagueNames = leagues
    ? leagues.map((l) => l.name)
    : [DEFAULT_LEAGUE, 'Standard', 'Hardcore']

  return (
    <div className="flex items-center gap-2">
      <label className="text-sm font-medium text-muted-foreground">League</label>
      <select
        value={league}
        onChange={(e) => setLeague(e.target.value)}
        className="rounded-md border border-border bg-secondary px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      >
        {leagueNames.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
    </div>
  )
}
