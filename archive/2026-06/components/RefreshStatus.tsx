import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'

interface Props {
  lastUpdated: Date | null
  isFetching: boolean
}

export function RefreshStatus({ lastUpdated, isFetching }: Props) {
  const queryClient = useQueryClient()
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const secondsAgo = lastUpdated ? Math.floor((now - lastUpdated.getTime()) / 1000) : null
  const nextRefreshIn = secondsAgo !== null ? Math.max(0, 300 - secondsAgo) : null

  function formatTime(s: number) {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`
  }

  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground">
      {lastUpdated && (
        <span>
          Updated {secondsAgo !== null && secondsAgo < 60
            ? `${secondsAgo}s ago`
            : lastUpdated.toLocaleTimeString()}
        </span>
      )}
      {nextRefreshIn !== null && (
        <span>· next in {formatTime(nextRefreshIn)}</span>
      )}
      <button
        onClick={() => queryClient.invalidateQueries({ queryKey: ['ninja'] })}
        disabled={isFetching}
        className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary disabled:opacity-50 transition-colors"
      >
        <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
        Refresh now
      </button>
    </div>
  )
}
