<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Vary: Origin');

function respond($status, $payload) {
  http_response_code($status);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

function releaseRateLock($rateFile) {
  if (is_resource($rateFile)) {
    flock($rateFile, LOCK_UN);
    fclose($rateFile);
  }
}

$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
$userAgent = isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '';
$allowedOrigins = array(
  'https://filmx.is-best.net',
  'https://www.filmx.is-best.net',
  'https://localhost',
  'capacitor://localhost',
  'filmx://app'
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

$configPath = __DIR__ . DIRECTORY_SEPARATOR . 'filmx-feedback-config.php';
if (!is_file($configPath) || !is_readable($configPath)) {
  respond(503, array('error' => 'Feedback storage is not configured.'));
}
define('FILMX_FEEDBACK_CONFIG_ACCESS', true);
$feedbackConfig = require $configPath;
if (!is_array($feedbackConfig) || !array_key_exists('mysqlPassword', $feedbackConfig)) {
  respond(503, array('error' => 'Feedback storage is not configured.'));
}
$databaseHost = isset($feedbackConfig['mysqlHost']) ? trim((string)$feedbackConfig['mysqlHost']) : '';
$databaseName = isset($feedbackConfig['mysqlDatabase']) ? trim((string)$feedbackConfig['mysqlDatabase']) : '';
$databaseUser = isset($feedbackConfig['mysqlUsername']) ? trim((string)$feedbackConfig['mysqlUsername']) : '';
$databasePassword = (string)$feedbackConfig['mysqlPassword'];
if ($databaseHost === '' || $databaseName === '' || $databaseUser === '') {
  respond(503, array('error' => 'Feedback storage is not configured.'));
}

$ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
$ratePath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'fmx_feedback_' . hash('sha256', $ip) . '.rate';
$rateFile = @fopen($ratePath, 'c+');
if (!$rateFile || !flock($rateFile, LOCK_EX)) {
  if ($rateFile) fclose($rateFile);
  respond(503, array('error' => 'Feedback service is temporarily unavailable.'));
}
$lastSent = (int)trim(stream_get_contents($rateFile));
if ($lastSent && time() - $lastSent < 30) {
  releaseRateLock($rateFile);
  respond(429, array('error' => 'Please wait before sending another message.'));
}

if (!class_exists('mysqli')) {
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback storage is unavailable on this host.'));
}
mysqli_report(MYSQLI_REPORT_OFF);
$database = new mysqli($databaseHost, $databaseUser, $databasePassword, $databaseName, 3306);
if ($database->connect_errno) {
  error_log('FilmX feedback database connection failed: ' . $database->connect_errno);
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback storage is temporarily unavailable.'));
}
if (!$database->set_charset('utf8mb4')) {
  error_log('FilmX feedback database charset setup failed: ' . $database->errno);
  $database->close();
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback storage is temporarily unavailable.'));
}
$createTable = "CREATE TABLE IF NOT EXISTS `feedback_submissions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `type` VARCHAR(20) NOT NULL,
  `name` VARCHAR(40) NOT NULL DEFAULT '',
  `email` VARCHAR(254) NOT NULL,
  `title` VARCHAR(90) NOT NULL DEFAULT '',
  `rating` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `message` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_feedback_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";
if (!$database->query($createTable)) {
  error_log('FilmX feedback table setup failed: ' . $database->errno);
  $database->close();
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback storage is temporarily unavailable.'));
}
$statement = $database->prepare('INSERT INTO `feedback_submissions` (`type`, `name`, `email`, `title`, `rating`, `message`) VALUES (?, ?, ?, ?, ?, ?)');
if (!$statement) {
  error_log('FilmX feedback insert preparation failed: ' . $database->errno);
  $database->close();
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback storage is temporarily unavailable.'));
}
$ratingValue = $type === 'Review' ? (int)$rating : 0;
if (!$statement->bind_param('ssssis', $type, $name, $email, $title, $ratingValue, $message) ||
    !$statement->execute()) {
  error_log('FilmX feedback insert failed: ' . $statement->errno);
  $statement->close();
  $database->close();
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback storage is temporarily unavailable.'));
}
$statement->close();
$database->close();
ftruncate($rateFile, 0);
rewind($rateFile);
fwrite($rateFile, (string)time());
fflush($rateFile);
releaseRateLock($rateFile);
respond(200, array('ok' => true));
