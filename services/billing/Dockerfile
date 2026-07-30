# PHP 8.5 — Sail + pdo_pgsql + nginx/php-fpm
FROM sail-8.5/app

WORKDIR /var/www/html
USER root

RUN apt-get update \
  && apt-get install -y --no-install-recommends php8.5-pgsql nginx php8.5-fpm \
  && rm -rf /var/lib/apt/lists/* \
  && rm -f /etc/nginx/sites-enabled/default

COPY . /var/www/html
RUN composer install --no-interaction --prefer-dist --optimize-autoloader \
  && chmod +x /var/www/html/docker-entrypoint.sh \
  && chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache \
  && cp /var/www/html/docker/php-fpm-www.conf /etc/php/8.5/fpm/pool.d/www.conf \
  && cp /var/www/html/docker/nginx-app.conf /etc/nginx/sites-available/nexus-billing.conf \
  && ln -sf /etc/nginx/sites-available/nexus-billing.conf /etc/nginx/sites-enabled/nexus-billing.conf

ENTRYPOINT ["/var/www/html/docker-entrypoint.sh"]
EXPOSE 8007
