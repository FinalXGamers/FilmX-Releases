<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Vary: Origin');

function respond($status, $payload) {
  http_response_code($status);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
$userAgent = isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '';
$allowedOrigins = array(
  'https://filmx.is-best.net',
  'https://www.filmx.is-best.net',
  'https://localhost',
  'capacitor://localhost'
);
$isLocalOrigin = $origin && preg_match('/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/', $origin);
$isDesktopFileOrigin = $origin === 'null' &&
  preg_match('/(?:^|\s)FilmXDesktop\/\d+\.\d+\.\d+(?:\s|$)/', $userAgent);

if ($origin && !in_array($origin, $allowedOrigins, true) && !$isLocalOrigin && !$isDesktopFileOrigin) {
  respond(403, array('error' => 'This origin is not allowed.'));
}
if ($origin) {
  header('Access-Control-Allow-Origin: ' . $origin);
  header('Access-Control-Allow-Methods: POST, OPTIONS');
  header('Access-Control-Allow-Headers: Content-Type');
}
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(204);
  exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  respond(405, array('error' => 'Method not allowed.'));
}

$webhook = 'PASTE_YOUR_DISCORD_WEBHOOK_URL_HERE';
$webhook = trim($webhook);
if ($webhook === 'PASTE_YOUR_DISCORD_WEBHOOK_URL_HERE') {
  $configPath = __DIR__ . DIRECTORY_SEPARATOR . 'filmx-feedback-config.php';
  if (is_file($configPath) && is_readable($configPath)) {
    define('FILMX_FEEDBACK_CONFIG_ACCESS', true);
    $feedbackConfig = require $configPath;
    $webhook = is_array($feedbackConfig) && isset($feedbackConfig['discordWebhookUrl'])
      ? trim((string)$feedbackConfig['discordWebhookUrl'])
      : '';
  }
}
$webhookInfo = $webhook ? parse_url($webhook) : false;
if (!$webhookInfo || !isset($webhookInfo['scheme'], $webhookInfo['host'], $webhookInfo['path']) ||
    $webhookInfo['scheme'] !== 'https' || $webhookInfo['host'] !== 'discord.com' ||
    !preg_match('#^/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$#', $webhookInfo['path'])) {
  respond(503, array('error' => 'Feedback delivery is not configured.'));
}

$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 12000) {
  respond(413, array('error' => 'The message is too large.'));
}
$input = json_decode($raw, true);
if (!is_array($input)) {
  respond(400, array('error' => 'Invalid feedback data.'));
}

$type = isset($input['type']) ? trim((string)$input['type']) : '';
$name = isset($input['name']) ? trim((string)$input['name']) : '';
$email = isset($input['email']) ? trim((string)$input['email']) : '';
$title = isset($input['title']) ? trim((string)$input['title']) : '';
$message = isset($input['message']) ? trim((string)$input['message']) : '';
$rating = isset($input['rating']) ? trim((string)$input['rating']) : '';
$length = function ($value) {
  return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
};

if (!in_array($type, array('Review', 'Bug report', 'Suggestion'), true) ||
    $length($name) > 40 || $length($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL) ||
    $length($title) > 90 || $length($message) < 5 || $length($message) > 1000) {
  respond(400, array('error' => 'Please check the feedback fields and try again.'));
}
if ($type === 'Review' && !in_array($rating, array('1', '2', '3', '4', '5'), true)) {
  respond(400, array('error' => 'Please select a valid review rating.'));
}

$ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
$ratePath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'fmx_feedback_' . hash('sha256', $ip) . '.rate';
$rateFile = @fopen($ratePath, 'c+');
if (!$rateFile || !flock($rateFile, LOCK_EX)) {
  if ($rateFile) fclose($rateFile);
  respond(503, array('error' => 'Feedback delivery is temporarily unavailable.'));
}
$lastSent = (int)trim(stream_get_contents($rateFile));
if ($lastSent && time() - $lastSent < 30) {
  flock($rateFile, LOCK_UN);
  fclose($rateFile);
  respond(429, array('error' => 'Please wait before sending another message.'));
}
$descriptions = array(
  'Review' => 'A user has submitted a FilmX review.',
  'Bug report' => 'A user has submitted a technical issue for review.',
  'Suggestion' => 'A user has submitted a product suggestion.'
);
$colors = array('Review' => 0x7c5cff, 'Bug report' => 0xf16d83, 'Suggestion' => 0x22b8a7);
$fields = array(
  array('name' => 'Submitted by', 'value' => $name !== '' ? $name : 'Not provided', 'inline' => true),
  array('name' => 'Reply email', 'value' => $email, 'inline' => true)
);
if ($type === 'Review') {
  $fields[] = array('name' => 'Rating', 'value' => $rating . ' / 5', 'inline' => true);
}
if ($title !== '') {
  $fields[] = array('name' => 'Film or show', 'value' => $title, 'inline' => false);
}
$fields[] = array('name' => 'Message', 'value' => $message, 'inline' => false);
$originHost = $origin ? parse_url($origin, PHP_URL_HOST) : 'FilmX app';
$discordPayload = array(
  'username' => 'FilmX Support',
  'allowed_mentions' => array('parse' => array()),
  'embeds' => array(array(
    'author' => array(
      'name' => 'FilmX Support Desk',
      'icon_url' => 'https://filmx.is-best.net/assets/logo-mark.svg'
    ),
    'title' => 'New ' . $type,
    'description' => $descriptions[$type],
    'color' => $colors[$type],
    'fields' => $fields,
    'footer' => array('text' => 'FilmX Feedback · ' . ($originHost ?: 'FilmX app')),
    'timestamp' => gmdate('c')
  ))
);
$encoded = json_encode($discordPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if ($encoded === false) {
  flock($rateFile, LOCK_UN);
  fclose($rateFile);
  respond(500, array('error' => 'The message could not be prepared.'));
}

$separator = strpos($webhook, '?') === false ? '?' : '&';
$deliveryUrl = $webhook . $separator . 'wait=true';
$response = false;
$status = 0;
if (function_exists('curl_init')) {
  $curl = curl_init($deliveryUrl);
  curl_setopt_array($curl, array(
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $encoded,
    CURLOPT_HTTPHEADER => array('Content-Type: application/json'),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 12,
    CURLOPT_FOLLOWLOCATION => false
  ));
  $response = curl_exec($curl);
  $status = (int)curl_getinfo($curl, CURLINFO_HTTP_CODE);
  curl_close($curl);
} elseif (filter_var(ini_get('allow_url_fopen'), FILTER_VALIDATE_BOOLEAN)) {
  $context = stream_context_create(array('http' => array(
    'method' => 'POST',
    'header' => "Content-Type: application/json\r\n",
    'content' => $encoded,
    'timeout' => 12,
    'ignore_errors' => true,
    'follow_location' => 0
  )));
  $response = @file_get_contents($deliveryUrl, false, $context);
  if (isset($http_response_header[0]) &&
      preg_match('/\s([0-9]{3})\s/', $http_response_header[0], $statusMatch)) {
    $status = (int)$statusMatch[1];
  }
} else {
  flock($rateFile, LOCK_UN);
  fclose($rateFile);
  respond(503, array('error' => 'Feedback delivery is unavailable on this host.'));
}

if ($response === false) {
  flock($rateFile, LOCK_UN);
  fclose($rateFile);
  respond(502, array('error' => 'Could not reach Discord. Check the server-side webhook configuration and outbound HTTPS access.'));
}
if ($status < 200 || $status >= 300) {
  flock($rateFile, LOCK_UN);
  fclose($rateFile);
  respond(502, array('error' => 'Discord rejected the feedback (HTTP ' . $status . '). Check the server-side webhook configuration.'));
}
ftruncate($rateFile, 0);
rewind($rateFile);
fwrite($rateFile, (string)time());
fflush($rateFile);
flock($rateFile, LOCK_UN);
fclose($rateFile);
respond(200, array('ok' => true));
