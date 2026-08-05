#!/bin/bash
# Entrypoint Core no compose.platform — nginx + php-fpm (concorrência real).
set -euo pipefail
cd /var/www/html

mkdir -p \
  storage/framework/cache/data \
  storage/framework/sessions \
  storage/framework/views \
  storage/logs \
  bootstrap/cache
chown -R sail:sail storage bootstrap/cache 2>/dev/null || true

echo "Waiting for MySQL at ${DB_HOST:-mysql-core}..."
for _ in $(seq 1 40); do
  if php -r 'try {
    new PDO(
      "mysql:host=" . getenv("DB_HOST") . ";port=" . (getenv("DB_PORT") ?: "3306"),
      getenv("DB_USERNAME") ?: "nexus",
      getenv("DB_PASSWORD") ?: ""
    );
    exit(0);
  } catch (Throwable $e) { exit(1); }' 2>/dev/null; then
    break
  fi
  sleep 2
done

php artisan migrate --force --no-interaction || true
php artisan nexus:demo-seed --no-interaction 2>/dev/null \
  || php artisan db:seed --force --no-interaction \
  || true

# -----------------------------------------------------------------------------
# Caches nativos do Laravel (R7)
#
# A versão anterior deste script não cacheava nada, com a justificativa de que
# APP_KEY/env do compose precisam chegar ao php-fpm em runtime. A preocupação é
# legítima, mas o lugar certo de resolver é AQUI e não no build: neste ponto o
# container já subiu e as variáveis do compose já existem no ambiente do processo,
# então `config:cache` congela os valores CERTOS.
#
# O que cada um evita, por request:
#   config:cache  -> ler e mesclar ~30 arquivos de config/
#   route:cache   -> reconstruir toda a tabela de rotas da API
#   event:cache   -> varrer listeners por reflexão
#   view:cache    -> compilar Blade sob demanda (poucas views aqui, mas é grátis)
#
# `clear` antes de `cache` porque um cache velho de um build anterior, montado em
# volume, é pior que nenhum cache.
#
# Nenhum é fatal: sem cache a aplicação funciona, só mais lenta. Mas route:cache
# falhando é sinal de rota com closure (que não serializa) e merece log visível.
# -----------------------------------------------------------------------------
php artisan config:clear --no-interaction >/dev/null 2>&1 || true
php artisan config:cache --no-interaction || echo "AVISO: config:cache falhou — seguindo sem cache de config"
php artisan event:cache  --no-interaction >/dev/null 2>&1 || true
php artisan view:cache   --no-interaction >/dev/null 2>&1 || true
php artisan route:cache  --no-interaction \
  || echo "AVISO: route:cache falhou (rota com closure não serializa?) — seguindo sem cache de rotas"

# php-fpm pool override + env críticos (clear_env=no ainda exige env[] para alguns hosts)
if [[ -f /var/www/html/docker/php-fpm-www.conf ]]; then
  cp /var/www/html/docker/php-fpm-www.conf /etc/php/8.5/fpm/pool.d/www.conf
  {
    echo "env[APP_KEY] = \"\${APP_KEY}\""
    echo "env[APP_ENV] = \"\${APP_ENV}\""
    echo "env[APP_DEBUG] = \"\${APP_DEBUG}\""
    echo "env[DB_HOST] = \"\${DB_HOST}\""
    echo "env[DB_DATABASE] = \"\${DB_DATABASE}\""
    echo "env[DB_USERNAME] = \"\${DB_USERNAME}\""
    echo "env[DB_PASSWORD] = \"\${DB_PASSWORD}\""
    echo "env[DB_CONNECTION] = \"\${DB_CONNECTION}\""
    echo "env[DB_PORT] = \"\${DB_PORT}\""
  } >> /etc/php/8.5/fpm/pool.d/www.conf
fi
if [[ -f /var/www/html/docker/nginx-app.conf ]]; then
  rm -f /etc/nginx/sites-enabled/default
  cp /var/www/html/docker/nginx-app.conf /etc/nginx/sites-available/nexus-core.conf
  ln -sf /etc/nginx/sites-available/nexus-core.conf /etc/nginx/sites-enabled/nexus-core.conf
fi

php-fpm8.5 --nodaemonize &
FPM_PID=$!
nginx -g 'daemon off;' &
NGX_PID=$!

term() {
  kill -TERM "$NGX_PID" "$FPM_PID" 2>/dev/null || true
  wait || true
}
trap term SIGTERM SIGINT

wait -n "$FPM_PID" "$NGX_PID"
term
