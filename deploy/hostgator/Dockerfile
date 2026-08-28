FROM php:8.3-apache

RUN docker-php-ext-install pdo_mysql \
  && a2enmod headers rewrite expires

COPY deploy/hostgator/php.ini /usr/local/etc/php/conf.d/hostgator.ini
COPY dist/hostgator/stage/public_html/ /var/www/html/
COPY dist/hostgator/stage/private/ /var/www/private/

RUN chown -R www-data:www-data /var/www/html /var/www/private
