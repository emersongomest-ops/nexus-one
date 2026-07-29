# syntax=docker/dockerfile:1.7
# Nexus Core Platform — Sail PHP 8.5 runtime (slimmed vs stock Laravel Sail).
# Digests pinned 2026-07-28. Refresh:
#   docker buildx imagetools inspect ubuntu:24.04
#
# Perf notes vs vendor Sail 8.5:
# - BuildKit apt cache mounts
# - single apt layer
# - drop Playwright, Postgres client, MongoDB, Swoole, Memcached, Imagick, ffmpeg
# - Node: npm only (no pnpm/bun/yarn global)
# - Xdebug optional (INSTALL_XDEBUG=true)

FROM ubuntu:24.04@sha256:4fbb8e6a8395de5a7550b33509421a2bafbc0aab6c06ba2cef9ebffbc7092d90

LABEL org.opencontainers.image.title="nexus-core-platform-sail"
LABEL org.opencontainers.image.description="Slim PHP 8.5 Sail runtime for Nexus One Core"
LABEL maintainer="Nexus One"

ARG WWWGROUP
ARG NODE_VERSION=22
ARG MYSQL_CLIENT="mysql-client"
ARG INSTALL_XDEBUG=false

WORKDIR /var/www/html

ENV DEBIAN_FRONTEND=noninteractive \
    TZ=UTC \
    LANG=C.UTF-8 \
    SUPERVISOR_PHP_COMMAND="/usr/bin/php -d variables_order=EGPCS /var/www/html/artisan serve --host=0.0.0.0 --port=80" \
    SUPERVISOR_PHP_USER="sail"

RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    rm -f /etc/apt/apt.conf.d/docker-clean \
    && echo 'Binary::apt::APT::Keep-Downloaded-Packages "true";' > /etc/apt/apt.conf.d/keep-cache \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        curl \
        dnsutils \
        gnupg \
        gosu \
        git \
        libcap2-bin \
        libpng-dev \
        sqlite3 \
        supervisor \
        unzip \
        zip \
    && mkdir -p /etc/apt/keyrings \
    && curl -fsSL 'https://keyserver.ubuntu.com/pks/lookup?op=get&search=0xb8dc7e53946656efbce4c1dd71daeaab4ad4cab6' \
        | gpg --dearmor -o /etc/apt/keyrings/ppa_ondrej_php.gpg \
    && echo "deb [signed-by=/etc/apt/keyrings/ppa_ondrej_php.gpg] https://ppa.launchpadcontent.net/ondrej/php/ubuntu noble main" \
        > /etc/apt/sources.list.d/ppa_ondrej_php.list \
    && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
        | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg \
    && echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_${NODE_VERSION}.x nodistro main" \
        > /etc/apt/sources.list.d/nodesource.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
        libgd3 \
        php8.5-bcmath \
        php8.5-cli \
        php8.5-curl \
        php8.5-gd \
        php8.5-igbinary \
        php8.5-intl \
        php8.5-mbstring \
        php8.5-msgpack \
        php8.5-mysql \
        php8.5-pcov \
        php8.5-readline \
        php8.5-redis \
        php8.5-sqlite3 \
        php8.5-xml \
        php8.5-zip \
        ${MYSQL_CLIENT} \
        nodejs \
    && if [ "$INSTALL_XDEBUG" = "true" ]; then apt-get install -y --no-install-recommends php8.5-xdebug; fi \
    && curl -fsSL https://getcomposer.org/installer \
        | php -- --install-dir=/usr/bin --filename=composer \
    && npm install -g npm@latest --silent \
    && setcap "cap_net_bind_service=+ep" /usr/bin/php8.5 \
    && apt-get purge -y --auto-remove -o APT::AutoRemove::RecommendsImportant=false \
    && rm -rf /tmp/* /var/tmp/*

RUN userdel -r ubuntu 2>/dev/null || true \
    && groupadd --force -g ${WWWGROUP} sail \
    && useradd -ms /bin/bash --no-user-group -g ${WWWGROUP} -u 1337 sail \
    && git config --global --add safe.directory /var/www/html

COPY start-container /usr/local/bin/start-container
COPY supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY php.ini /etc/php/8.5/cli/conf.d/99-sail.ini
RUN chmod +x /usr/local/bin/start-container

EXPOSE 80/tcp

ENTRYPOINT ["start-container"]
