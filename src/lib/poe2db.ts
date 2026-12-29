import catalog from '../../server/data/uniques-catalog.json'

/** Fiche poe2db d'un objet, d'après son nom anglais exact. */
export const poe2dbUrl = (name: string) =>
  catalog.source + encodeURIComponent(name.replace(/'/g, '').replace(/ /g, '_'))
    // poe2db répond 404 si les parenthèses ne sont pas encodées.
    .replace(/\(/g, '%28').replace(/\)/g, '%29')
