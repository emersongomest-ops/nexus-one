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
# sem config:cache aqui — APP_KEY/env do compose devem chegar ao php-fpm em runtime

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
