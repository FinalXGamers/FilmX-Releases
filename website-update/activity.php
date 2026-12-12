<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Vary: Origin');

function activityRespond($status, $payload) {
  http_response_code($status);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
$userAgent = isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '';
$allowedOrigins = array(
  'https://filmx.is-best.net',
  'https://www.filmx.is-best.net',
  'https://filmx.great-site.net',
  'https://www.filmx.great-site.net',
  'https://localhost',
  'capacitor://localhost',
  'filmx://app'
);
$isLocalOrigin = $origin && preg_match('/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/', $origin);
$isDesktopFileOrigin = $origin === 'null' &&
  preg_match('/(?:^|\s)FilmXDesktop\/\d+\.\d+\.\d+(?:\s|$)/', $userAgent);

if ($origin && !in_array($origin, $allowedOrigins, true) && !$isLocalOrigin && !$isDesktopFileOrigin) {
  activityRespond(403, array('error' => 'This origin is not allowed.'));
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
  activityRespond(405, array('error' => 'Method not allowed.'));
}

$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 1600) {
  activityRespond(413, array('error' => 'The activity event is too large.'));
}
$input = json_decode($raw, true);
if (!is_array($input)) {
  activityRespond(400, array('error' => 'Invalid activity event.'));
}

$event = isset($input['event']) ? trim((string)$input['event']) : '';
$mediaId = isset($input['mediaId']) ? trim((string)$input['mediaId']) : '';
$mediaType = isset($input['mediaType']) ? trim((string)$input['mediaType']) : '';
$title = isset($input['title']) ? trim((string)$input['title']) : '';
if (!in_array($event, array('title_open', 'play_click'), true) ||
    !preg_match('/^(tt[0-9]{7,10}|tmdb-(tv|mv)-[0-9]{1,10})$/', $mediaId) ||
    !in_array($mediaType, array('movie', 'tv'), true) ||
    $title === '' || strlen($title) > 180) {
  activityRespond(400, array('error' => 'Please check the activity event.'));
}

mysqli_report(MYSQLI_REPORT_OFF);
$configPath = __DIR__ . DIRECTORY_SEPARATOR . 'filmx-feedback-config.php';
if (!is_file($configPath) || !is_readable($configPath)) {
  activityRespond(503, array('error' => 'Activity storage is not configured.'));
}
define('FILMX_FEEDBACK_CONFIG_ACCESS', true);
$feedbackConfig = require $configPath;
if (!is_array($feedbackConfig) || !array_key_exists('mysqlPassword', $feedbackConfig)) {
  activityRespond(503, array('error' => 'Activity storage is not configured.'));
}

$databaseHost = isset($feedbackConfig['mysqlHost']) ? trim((string)$feedbackConfig['mysqlHost']) : '';
$databaseName = isset($feedbackConfig['mysqlDatabase']) ? trim((string)$feedbackConfig['mysqlDatabase']) : '';
$databaseUser = isset($feedbackConfig['mysqlUsername']) ? trim((string)$feedbackConfig['mysqlUsername']) : '';
$databasePassword = (string)$feedbackConfig['mysqlPassword'];
if ($databaseHost === '' || $databaseName === '' || $databaseUser === '') {
  activityRespond(503, array('error' => 'Activity storage is not configured.'));
}

$database = new mysqli($databaseHost, $databaseUser, $databasePassword, $databaseName);
if ($database->connect_errno) {
  error_log('FilmX activity database connection failed: ' . $database->connect_errno);
  activityRespond(503, array('error' => 'Activity storage is temporarily unavailable.'));
}
if (!$database->set_charset('utf8mb4')) {
  error_log('FilmX activity database charset setup failed: ' . $database->errno);
  $database->close();
  activityRespond(503, array('error' => 'Activity storage is temporarily unavailable.'));
}

$createTable = "CREATE TABLE IF NOT EXISTS `film_activity_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `event` VARCHAR(20) NOT NULL,
  `media_id` VARCHAR(32) NOT NULL,
  `media_type` VARCHAR(8) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_created_at` (`created_at`),
  KEY `idx_activity_media` (`media_id`, `event`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";
if (!$database->query($createTable)) {
  error_log('FilmX activity table setup failed: ' . $database->errno);
  $database->close();
  activityRespond(503, array('error' => 'Activity storage is temporarily unavailable.'));
}

$instanceKey = hash('sha256', __DIR__);
$cleanupPath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'fmx_activity_' . $instanceKey . '_cleanup.state';
$cleanupFile = @fopen($cleanupPath, 'c+');
if (!$cleanupFile || !flock($cleanupFile, LOCK_EX)) {
  if ($cleanupFile) fclose($cleanupFile);
  $database->close();
  activityRespond(503, array('error' => 'Activity service is temporarily unavailable.'));
}
$lastCleanup = (int)trim(stream_get_contents($cleanupFile));
if (!$lastCleanup || time() - $lastCleanup >= 86400) {
  if (!$database->query("DELETE FROM `film_activity_events`
    WHERE `created_at` < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY) LIMIT 20000")) {
    error_log('FilmX activity retention cleanup failed: ' . $database->errno);
    flock($cleanupFile, LOCK_UN);
    fclose($cleanupFile);
    $database->close();
    activityRespond(503, array('error' => 'Activity service is temporarily unavailable.'));
  }
  rewind($cleanupFile);
  ftruncate($cleanupFile, 0);
  fwrite($cleanupFile, (string)time());
  fflush($cleanupFile);
}
flock($cleanupFile, LOCK_UN);
fclose($cleanupFile);

$ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
$ratePath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'fmx_activity_' . $instanceKey . '_' . hash('sha256', $ip) . '.rate';
$rateFile = @fopen($ratePath, 'c+');
if (!$rateFile || !flock($rateFile, LOCK_EX)) {
  if ($rateFile) fclose($rateFile);
  $database->close();
  activityRespond(503, array('error' => 'Activity service is temporarily unavailable.'));
}
$rateState = json_decode(stream_get_contents($rateFile), true);
if (!is_array($rateState) || !isset($rateState['started']) || time() - (int)$rateState['started'] >= 3600) {
  $rateState = array('started' => time(), 'count' => 0);
}
if ((int)$rateState['count'] >= 600) {
  flock($rateFile, LOCK_UN);
  fclose($rateFile);
  $database->close();
  activityRespond(429, array('error' => 'Activity limit reached. Try again later.'));
}
$rateState['count'] = (int)$rateState['count'] + 1;
rewind($rateFile);
ftruncate($rateFile, 0);
fwrite($rateFile, json_encode($rateState));
fflush($rateFile);
flock($rateFile, LOCK_UN);
fclose($rateFile);

$statement = $database->prepare('INSERT INTO `film_activity_events` (`event`, `media_id`, `media_type`, `title`) VALUES (?, ?, ?, ?)');
if (!$statement) {
  error_log('FilmX activity insert preparation failed: ' . $database->errno);
  $database->close();
  activityRespond(503, array('error' => 'Activity service is temporarily unavailable.'));
}
if (!$statement->bind_param('ssss', $event, $mediaId, $mediaType, $title) || !$statement->execute()) {
  error_log('FilmX activity insert failed: ' . $statement->errno);
  $statement->close();
  $database->close();
  activityRespond(503, array('error' => 'Activity service is temporarily unavailable.'));
}

$statement->close();
$database->close();
activityRespond(200, array('ok' => true));
