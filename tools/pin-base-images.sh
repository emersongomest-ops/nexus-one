#!/usr/bin/env bash
# =============================================================================
# Fixa (ou atualiza) o digest das imagens base nos Dockerfiles.
#
# POR QUE: `FROM node:24-bookworm-slim` é uma TAG, e tag é mutável. O mesmo
# Dockerfile buildado hoje e daqui a duas semanas pode produzir imagens
# diferentes — build não reprodutível, e uma tag comprometida no registry entra
# sem ninguém perceber. O digest é endereço de conteúdo: imutável.
#
# POR QUE NÃO É DE GRAÇA: digest também congela as CVEs da base. Pinar e nunca
# atualizar é PIOR que não pinar. Por isso este script existe — pinar tem que
# vir junto com um jeito barato de repinar. Rodar ao menos mensalmente, e
# idealmente via Renovate/Dependabot (ambos entendem `FROM img:tag@sha256:...`).
#
# FORMATO ADOTADO:  FROM node:24-bookworm-slim@sha256:<digest>
# Mantém tag E digest: a tag documenta a intenção para quem lê, o digest garante
# a reprodutibilidade. Só o digest ficaria ilegível.
#
# USO:
#   ./tools/pin-base-images.sh            # mostra o que mudaria
#   ./tools/pin-base-images.sh --write    # aplica nos Dockerfiles
#
# Requer Docker (buildx) — não roda em ambiente sem daemon.
# =============================================================================
set -euo pipefail

WRITE=false
[[ "${1:-}" == "--write" ]] && WRITE=true

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Imagens base externas em uso. `sail-8.5/app` é LOCAL (buildada de
# services/core-platform/docker/8.5/Dockerfile) e por isso não entra aqui —
# imagem local não tem digest de registry. O que ela usa como base (ubuntu:24.04)
# já está pinado lá.
BASE_IMAGES=(
  "node:24-bookworm-slim"
  "ubuntu:24.04"
)

if ! command -v docker >/dev/null 2>&1; then
  echo "ERRO: docker não encontrado. Este script precisa do daemon para resolver digest." >&2
  exit 1
fi

changed=0
for img in "${BASE_IMAGES[@]}"; do
  echo "==> resolvendo $img"
  digest="$(docker buildx imagetools inspect "$img" --format '{{println .Manifest.Digest}}' 2>/dev/null | head -1 | tr -d '[:space:]')"

  if [[ -z "$digest" ]]; then
    echo "    FALHOU ao resolver digest de $img (offline? sem permissão?)" >&2
    continue
  fi
  echo "    $digest"

  # Casa tanto `FROM img` quanto `FROM img@sha256:antigo`, preservando o que vier
  # depois (ex.: " AS deps").
  #
  # O `tr -d '\r'` na detecção não é decorativo: este repo tem Dockerfiles com CRLF
  # e, em ERE, `\r` vale a LETRA "r" — não o carriage return. Sem normalizar, o `$`
  # nunca casa logo após o nome da imagem e o script pula os arquivos em silêncio
  # (aconteceu: 5 dos 8 Dockerfiles ficaram de fora na primeira versão).
  # O perl abaixo não precisa disso porque ancora só no início da linha.
  while IFS= read -r file; do
    if tr -d '\r' < "$file" | grep -qE "^FROM +${img}(@sha256:[a-f0-9]+)?( |$)"; then
      echo "    - $file"
      changed=1
      if $WRITE; then
        perl -pi -e "s{^FROM +\Q${img}\E(\@sha256:[a-f0-9]+)?}{FROM ${img}\@${digest}}" "$file"
      fi
    fi
  done < <(git ls-files | grep -iE '(^|/)Dockerfile' || true)
done

if ! $WRITE; then
  echo ""
  echo "(dry-run — rode com --write para aplicar)"
elif [[ $changed -eq 1 ]]; then
  echo ""
  echo "Digests aplicados. Revise o diff e rode um build completo antes de commitar:"
  echo "  docker compose -f compose.platform.yaml --env-file .env.platform build"
fi
