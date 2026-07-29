#!/bin/bash
set -euo pipefail
cd /var/www/html

# Laravel skeleton omits empty framework dirs from git; /up needs cache path.
mkdir -p \
  storage/framework/cache/data \
  storage/framework/sessions \
  storage/framework/views \
  storage/logs \
  bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache 2>/dev/null || true

php artisan migrate --force --no-interaction || true
exec php artisan serve --host=0.0.0.0 --port=8007
