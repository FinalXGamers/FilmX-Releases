<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data)) { echo '{"ok":false}'; exit; }

$log = __DIR__ . '/error.log';
if (is_file($log) && filesize($log) > 524288) @rename($log, __DIR__ . '/error.old.log');

$clean = function ($v) { return substr(str_replace(array("\r", "\n", "\t"), ' ', (string) $v), 0, 400); };

$line = '[' . date('Y-m-d H:i:s') . '] ' . $clean($data['kind'] ?? 'error') . ' | '
  . $clean($data['file'] ?? '-') . ':' . $clean($data['line'] ?? '-') . ' | '
  . $clean($data['msg'] ?? '') . ' | ' . $clean($data['page'] ?? '') . ' | '
  . $clean($_SERVER['HTTP_USER_AGENT'] ?? '') . ' | ' . $clean($_SERVER['REMOTE_ADDR'] ?? '') . "\n";

@file_put_contents($log, $line, FILE_APPEND | LOCK_EX);
echo '{"ok":true}';
