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

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $historySteps = isset($_GET['i']) && $_GET['i'] === '1' ? 2 : 1;
  header('Content-Type: text/html; charset=utf-8');
  ?>
  <!doctype html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="dark">
    <title>FilmX Feedback</title>
    <style>
      :root { color-scheme: dark; font-family: system-ui, sans-serif; background: #0b0d13; color: #f5f6fa; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; padding: 28px 16px; }
      main { max-width: 560px; margin: 0 auto; }
      h1 { margin: 0 0 8px; font-size: 1.8rem; }
      p { color: #a9adbb; line-height: 1.5; }
      form { display: grid; gap: 16px; margin-top: 24px; }
      label { display: grid; gap: 7px; font-size: .92rem; font-weight: 600; }
      input, select, textarea { width: 100%; padding: 12px; border: 1px solid #343847; border-radius: 9px; background: #151823; color: #f5f6fa; font: inherit; }
      textarea { min-height: 150px; resize: vertical; }
      button { min-height: 46px; border: 0; border-radius: 9px; padding: 12px 18px; background: #7865f5; color: white; font: inherit; font-weight: 700; cursor: pointer; }
      button.secondary { background: #252a38; }
      button:disabled { opacity: .65; cursor: wait; }
      #status { min-height: 1.5em; margin: 0; }
      #status.error { color: #ff8e98; }
      #status.success { color: #87e0b1; }
    </style>
  </head>
  <body>
    <main>
      <h1>Send feedback to FilmX</h1>
      <p>Your message is submitted securely to the FilmX support team.</p>
      <form id="feedback-form">
        <label>What is this about?
          <select name="type" id="feedback-type" required>
            <option>Suggestion</option><option>Review</option><option>Bug report</option>
          </select>
        </label>
        <label>Your name (optional)
          <input name="name" maxlength="40" autocomplete="name">
        </label>
        <label id="email-label">Reply email (required)
          <input name="email" id="feedback-email" type="email" maxlength="254" autocomplete="email" required>
        </label>
        <label>Film or show (optional)
          <input name="title" maxlength="90">
        </label>
        <label>Rating (for reviews)
          <select name="rating">
            <option value="">Not a review</option>
            <option value="5">5 — Excellent</option><option value="4">4 — Good</option>
            <option value="3">3 — Okay</option><option value="2">2 — Weak</option><option value="1">1 — Bad</option>
          </select>
        </label>
        <label>Message
          <textarea name="message" minlength="5" maxlength="1000" required></textarea>
        </label>
        <button id="submit" type="submit">Send feedback</button>
        <button id="back" class="secondary" type="button">Back to FilmX</button>
        <p id="status" role="status" aria-live="polite"></p>
      </form>
    </main>
    <script>
      (function () {
        var form = document.getElementById('feedback-form');
        var button = document.getElementById('submit');
        var back = document.getElementById('back');
        var status = document.getElementById('status');
        var type = document.getElementById('feedback-type');
        var email = document.getElementById('feedback-email');
        var emailLabel = document.getElementById('email-label');
        var historySteps = <?php echo $historySteps; ?>;

        back.addEventListener('click', function () {
          if (history.length > historySteps) history.go(-historySteps);
        });

        type.addEventListener('change', function () {
          email.required = type.value !== 'Review';
          emailLabel.firstChild.textContent = email.required ? 'Reply email (required)' : 'Reply email (optional)';
        });

        form.addEventListener('submit', async function (event) {
          event.preventDefault();
          var fields = new FormData(form);
          var payload = {};
          fields.forEach(function (value, key) { payload[key] = String(value).trim(); });
          if (payload.type !== 'Review') payload.rating = '';

          button.disabled = true;
          button.textContent = 'Sending…';
          status.className = '';
          status.textContent = '';
          try {
            var response = await fetch(location.pathname + location.search, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
              body: JSON.stringify(payload)
            });
            var result = await response.json();
            if (!response.ok || !result || result.ok !== true) {
              throw new Error(result && result.error ? result.error : 'Feedback could not be submitted.');
            }
            status.className = 'success';
            status.textContent = 'Feedback received. Returning to FilmX…';
            button.textContent = 'Sent';
            setTimeout(function () {
              if (history.length > historySteps) history.go(-historySteps);
              else status.textContent = 'Feedback received. You can return to FilmX now.';
            }, 900);
          } catch (error) {
            status.className = 'error';
            status.textContent = error.message || 'Feedback could not be submitted. Please try again.';
            button.disabled = false;
            button.textContent = 'Send feedback';
          }
        });
      })();
    </script>
  </body>
  </html>
  <?php
  exit;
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
    $length($name) > 40 || $length($email) > 254 ||
    ($type !== 'Review' && $email === '') ||
    ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) ||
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
