<?php
if (!defined('FILMX_FEEDBACK_CONFIG_ACCESS')) {
    http_response_code(404);
    exit;
}

return array(
    'mysqlHost' => 'YOUR_MYSQL_HOST',
    'mysqlDatabase' => 'YOUR_DATABASE_NAME',
    'mysqlUsername' => 'YOUR_MYSQL_USERNAME',
    'mysqlPassword' => 'YOUR_MYSQL_PASSWORD'
);
