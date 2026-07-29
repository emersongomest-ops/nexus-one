# PHP 8.5 — imagem Sail do Core + pdo_pgsql
FROM sail-8.5/app

WORKDIR /var/www/html
USER root

# Sail (Ubuntu + ondrej/php): sem docker-php-ext-install — pacote apt.
RUN apt-get update \
  && apt-get install -y --no-install-recommends php8.5-pgsql \
  && rm -rf /var/lib/apt/lists/*

COPY . /var/www/html
RUN composer install --no-interaction --prefer-dist --optimize-autoloader \
  && chmod +x /var/www/html/docker-entrypoint.sh \
  && chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache

ENTRYPOINT ["/var/www/html/docker-entrypoint.sh"]
EXPOSE 8007
