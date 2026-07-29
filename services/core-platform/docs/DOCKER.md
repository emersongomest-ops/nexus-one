# Docker — Core Platform

## Runtime

Imagem app: `services/core-platform/docker/8.5/` (Sail PHP 8.5 slim, **fora do vendor**).

| Otimização | Detalhe |
|------------|---------|
| Digest pin | `ubuntu:24.04`, `mysql:8.4`, `redis:alpine` |
| BuildKit cache | apt cache mounts no Dockerfile (`DOCKER_BUILDKIT=1`) |
| Slim packages | sem Playwright/Postgres/Mongo/Swoole/Imagick/ffmpeg |
| Xdebug | off por default (`SAIL_XDEBUG=true` para ligar) |
| depends_on healthy | app sobe após mysql/redis healthy |

## Rebuild

```bash
cd services/core-platform
export WWWUSER=1000 WWWGROUP=1000
DOCKER_BUILDKIT=1 docker compose build --pull laravel.test
docker compose up -d
```

## Atualizar digests

```bash
docker buildx imagetools inspect ubuntu:24.04
docker buildx imagetools inspect mysql:8.4
docker buildx imagetools inspect redis:alpine
```

Cole o digest do **index** (`Digest:` no topo) em `Dockerfile` / `compose.yaml`.
