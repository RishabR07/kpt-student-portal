<?php
declare(strict_types=1);

/**
 * Copy this file to `config.php` and fill in your Hostinger MySQL credentials.
 * Keep `config.php` OUT of git and OUT of the webroot.
 */
return [
  'MYSQL_HOST' => 'localhost',
  'MYSQL_PORT' => 3306,
  'MYSQL_USER' => 'your_user',
  'MYSQL_PASSWORD' => 'your_password',
  'MYSQL_DATABASE' => 'your_database',
  'API_CORS_ORIGIN' => 'http://localhost:5173',
  'JWT_SECRET' => 'change-me',
];

