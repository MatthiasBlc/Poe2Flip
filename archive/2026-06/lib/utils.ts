import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatEx(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
  if (value >= 100) return value.toFixed(1)
  if (value >= 10) return value.toFixed(2)
  if (value >= 1) return value.toFixed(3)
  if (value >= 0.001) return value.toFixed(4)
  // Sub-millionth values: show in chaos-equivalent with 4 sig digits
  return `<0.001`
}

export function formatChaos(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(2)
}
