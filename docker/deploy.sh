#!/usr/bin/env bash
# Crée ou met à jour la stack « poeflip » dans Portainer, puis attend que la nouvelle version réponde.
# Lancé par .github/workflows/deploy.yml. Revenir en arrière : relancer avec un ancien TAG.
set -euo pipefail

for var in PORTAINER_URL PORTAINER_API ENDPOINT_ID REGISTRY_URL APP_HOST APP_PASSWORD POSTGRES_PASSWORD TAG; do
  [ -n "${!var:-}" ] || { echo "Variable manquante : ${var}" >&2; exit 1; }
done
[[ "${POSTGRES_PASSWORD}" =~ ^[A-Za-z0-9]+$ ]] || {
  echo "POSTGRES_PASSWORD : lettres et chiffres seulement" >&2; exit 1; }
# Portainer et Docker Compose interprètent $, #, les guillemets et les espaces.
[[ "${APP_PASSWORD}" =~ ^[A-Za-z0-9.,:_~+/=@%!-]{16,}$ ]] || {
  echo "APP_PASSWORD : 16 caractères au moins, sans espace, guillemet, \$ ni #" >&2; exit 1; }

STACK=poeflip
HEALTH_URL=${HEALTH_URL:-https://${APP_HOST}/health}
BODY=$(mktemp)
trap 'rm -f "${BODY}"' EXIT

# api <méthode> <chemin> [json] : écrit la réponse dans BODY, échoue avec le message de Portainer.
api() {
  local code
  code=$(curl -sS --max-time 300 -o "${BODY}" -w '%{http_code}' -X "$1" "${PORTAINER_URL%/}/api/$2" \
    -H "X-API-Key: ${PORTAINER_API}" -H 'Content-Type: application/json' ${3:+--data-binary @-} <<<"${3:-}")
  if [ "${code}" -lt 200 ] || [ "${code}" -ge 300 ]; then
    echo "Portainer a répondu ${code} ($1 $2)" >&2
    jq -r '.message // empty, .details // empty' "${BODY}" >&2 2>/dev/null || true
    return 1
  fi
}

PAYLOAD=$(jq -n --rawfile file "$(dirname "$0")/compose.prod.yml" --arg name "${STACK}" '{
  name: $name, stackFileContent: $file, prune: true, pullImage: true,
  env: [$ENV | {APP_HOST, APP_PASSWORD, POSTGRES_PASSWORD, REGISTRY_URL, TAG}
        | to_entries[] | {name: .key, value: .value}]
}')

api GET stacks
STACK_ID=$(jq -r --arg name "${STACK}" --argjson endpoint "${ENDPOINT_ID}" \
  '[.[] | select(.Name == $name and .EndpointId == $endpoint)][0].Id // empty' "${BODY}")
if [ -n "${STACK_ID}" ]; then
  echo "Mise à jour de la stack ${STACK} (${TAG})"
  api PUT "stacks/${STACK_ID}?endpointId=${ENDPOINT_ID}" "${PAYLOAD}"
else
  echo "Création de la stack ${STACK} (${TAG})"
  api POST "stacks/create/standalone/string?endpointId=${ENDPOINT_ID}" "${PAYLOAD}"
fi

echo "Attente de la version ${TAG}"
for _ in $(seq 1 "${TRIES:-30}"); do
  if [ "$(curl -fsS --max-time 5 "${HEALTH_URL}" 2>/dev/null | jq -r .version 2>/dev/null)" = "${TAG}" ]; then
    echo "En ligne"
    exit 0
  fi
  sleep "${DELAY:-10}"
done
echo "Le site ne répond pas dans la version ${TAG}. Vérifier le DNS, puis les journaux de poeflip-app dans Portainer." >&2
exit 1
