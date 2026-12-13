<?php
$isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_name('FilmXOwner');
session_set_cookie_params(array(
  'lifetime' => 0,
  'path' => '/',
  'secure' => $isHttps,
  'httponly' => true,
  'samesite' => 'Strict'
));
session_start();

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");

function ownerHtml($value) {
  return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function ownerRedirect() {
  header('Location: owner.php', true, 303);
  exit;
}

function ownerRateLimit($ip, $failed) {
  $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'fmx_owner_' . hash('sha256', $ip) . '.rate';
  $file = @fopen($path, 'c+');
  if (!$file || !flock($file, LOCK_EX)) {
    if ($file) fclose($file);
    return 900;
  }

  $state = json_decode(stream_get_contents($file), true);
  if (!is_array($state) || !isset($state['started'], $state['count']) ||
      time() - (int)$state['started'] >= 900) {
    $state = array('started' => time(), 'count' => 0);
  }

  $remaining = max(0, 900 - (time() - (int)$state['started']));
  if ($failed === false) {
    $state = array('started' => time(), 'count' => 0);
  } elseif ($failed === true && (int)$state['count'] < 5) {
    $state['count'] = (int)$state['count'] + 1;
  }
  $blocked = (int)$state['count'] >= 5 ? $remaining : 0;
  rewind($file);
  ftruncate($file, 0);
  fwrite($file, json_encode($state));
  fflush($file);
  flock($file, LOCK_UN);
  fclose($file);
  return $blocked;
}

function ownerPageStart($title) {
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8">' .
    '<meta name="viewport" content="width=device-width, initial-scale=1">' .
    '<title>' . ownerHtml($title) . ' · FilmX Owner</title><style>' .
    '*{box-sizing:border-box}body{margin:0;padding:24px;background:#090b12;color:#f5f6fa;' .
    'font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}main{width:min(100%,1080px);margin:0 auto}' .
    '.card{margin:0 0 16px;padding:20px;border:1px solid #293044;border-radius:14px;background:#141824}' .
    'h1,h2,h3,p{margin-top:0}h1{font-size:clamp(24px,4vw,34px)}h2{font-size:18px}' .
    '.muted{color:#a7afc1}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}' .
    '.metric{padding:16px;border:1px solid #30384d;border-radius:12px;background:#10141e}' .
    '.metric strong{display:block;font-size:26px}.metric span{color:#a7afc1;font-size:13px}' .
    'label{display:grid;gap:7px;margin:12px 0;font-weight:600}input,select{width:100%;padding:12px;border:1px solid #434c64;' .
    'border-radius:8px;background:#0d111a;color:#fff;font:inherit}button{padding:10px 15px;border:0;border-radius:8px;' .
    'background:#715bff;color:#fff;font:inherit;font-weight:700;cursor:pointer}button.secondary{border:1px solid #434c64;' .
    'background:#202638}.error{color:#ff9ea7}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;min-width:560px}' .
    'th,td{text-align:left;vertical-align:top;padding:10px;border-bottom:1px solid #2b3142}th{color:#b9c1d3;font-size:12px}' .
    'td{overflow-wrap:anywhere;font-size:13px}.message{white-space:pre-wrap;min-width:180px;max-width:420px}' .
    'form.inline{display:inline}@media(max-width:540px){body{padding:14px}.card{padding:16px}}</style></head><body><main>';
}

function ownerPageEnd() {
  echo '</main></body></html>';
}

function ownerDatabase($feedbackConfig) {
  mysqli_report(MYSQLI_REPORT_OFF);
  $host = isset($feedbackConfig['mysqlHost']) ? trim((string)$feedbackConfig['mysqlHost']) : '';
  $name = isset($feedbackConfig['mysqlDatabase']) ? trim((string)$feedbackConfig['mysqlDatabase']) : '';
  $user = isset($feedbackConfig['mysqlUsername']) ? trim((string)$feedbackConfig['mysqlUsername']) : '';
  $password = isset($feedbackConfig['mysqlPassword']) ? (string)$feedbackConfig['mysqlPassword'] : '';
  if ($host === '' || $name === '' || $user === '') return null;

  $database = new mysqli($host, $user, $password, $name);
  if ($database->connect_errno) {
    error_log('FilmX owner dashboard database connection failed: ' . $database->connect_errno);
    return null;
  }
  if (!$database->set_charset('utf8mb4')) {
    error_log('FilmX owner dashboard database charset setup failed: ' . $database->errno);
    $database->close();
    return null;
  }
  return $database;
}

function ownerReadRows($database, $query) {
  $result = $database->query($query);
  if (!$result) {
    error_log('FilmX owner dashboard query failed: ' . $database->errno);
    return false;
  }
  $rows = array();
  while ($row = $result->fetch_assoc()) $rows[] = $row;
  $result->free();
  return $rows;
}

if (!isset($_SESSION['owner_csrf']) || !is_string($_SESSION['owner_csrf'])) {
  $_SESSION['owner_csrf'] = bin2hex(random_bytes(32));
}
$csrf = $_SESSION['owner_csrf'];
$ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
$error = '';
$notice = '';

$ownerConfigPath = __DIR__ . DIRECTORY_SEPARATOR . 'filmx-owner-config.php';
$ownerConfig = null;
if (is_file($ownerConfigPath) && is_readable($ownerConfigPath)) {
  define('FILMX_OWNER_CONFIG_ACCESS', true);
  $ownerConfig = require $ownerConfigPath;
}
$ownerPasswordHash = is_array($ownerConfig) && isset($ownerConfig['passwordHash'])
  ? trim((string)$ownerConfig['passwordHash'])
  : '';
$configured = $ownerPasswordHash !== '' && $ownerPasswordHash !== 'REPLACE_WITH_A_PASSWORD_HASH';

if (isset($_SESSION['owner_authenticated']) && $_SESSION['owner_authenticated'] &&
    isset($_SESSION['owner_last_activity']) && time() - (int)$_SESSION['owner_last_activity'] > 1800) {
  unset($_SESSION['owner_authenticated'], $_SESSION['owner_last_activity']);
  session_regenerate_id(true);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $postedCsrf = isset($_POST['csrf']) ? (string)$_POST['csrf'] : '';
  if ($postedCsrf === '' || !hash_equals($csrf, $postedCsrf)) {
    http_response_code(400);
    $error = 'The form expired. Reload this page and try again.';
  } elseif (isset($_POST['logout'])) {
    unset($_SESSION['owner_authenticated'], $_SESSION['owner_last_activity']);
    session_regenerate_id(true);
    $_SESSION['owner_csrf'] = bin2hex(random_bytes(32));
    ownerRedirect();
  } elseif (!$configured) {
    http_response_code(503);
    $error = 'Owner access is not configured on this host yet.';
  } elseif (!isset($_SESSION['owner_authenticated']) || !$_SESSION['owner_authenticated']) {
    $blocked = ownerRateLimit($ip, null);
    if ($blocked > 0) {
      http_response_code(429);
      $error = 'Too many sign-in attempts. Try again in about ' . (int)ceil($blocked / 60) . ' minutes.';
    } else {
      $password = isset($_POST['password']) ? (string)$_POST['password'] : '';
      if (strlen($password) > 4096 || !password_verify($password, $ownerPasswordHash)) {
        $blocked = ownerRateLimit($ip, true);
        http_response_code($blocked > 0 ? 429 : 401);
        $error = $blocked > 0
          ? 'Too many sign-in attempts. Try again in about 15 minutes.'
          : 'Sign-in failed. Check your password and try again.';
      } else {
        ownerRateLimit($ip, false);
        session_regenerate_id(true);
        $_SESSION['owner_authenticated'] = true;
        $_SESSION['owner_last_activity'] = time();
        $_SESSION['owner_csrf'] = bin2hex(random_bytes(32));
        ownerRedirect();
      }
    }
  }
}

if (!$configured) {
  http_response_code(503);
  ownerPageStart('Owner access setup');
  echo '<section class="card"><h1>Owner dashboard setup</h1>' .
    '<p class="muted">This private dashboard is disabled until a password hash is configured on the host.</p>' .
    '<p>Copy <code>filmx-owner-config.example.php</code> to <code>filmx-owner-config.php</code> on the server, ' .
    'then replace the example value with a PHP password hash. Keep the private config out of GitHub.</p></section>';
  ownerPageEnd();
  exit;
}

if (!isset($_SESSION['owner_authenticated']) || !$_SESSION['owner_authenticated']) {
  ownerPageStart('Sign in');
  echo '<section class="card"><h1>FilmX owner sign-in</h1><p class="muted">Private dashboard access.</p>';
  if ($error !== '') echo '<p class="error" role="alert">' . ownerHtml($error) . '</p>';
  echo '<form method="post" action="owner.php"><input type="hidden" name="csrf" value="' . ownerHtml($csrf) . '">' .
    '<label for="password">Owner password<input id="password" name="password" type="password" ' .
    'autocomplete="current-password" maxlength="4096" required autofocus></label>' .
    '<button type="submit">Sign in</button></form></section>';
  ownerPageEnd();
  exit;
}

$_SESSION['owner_last_activity'] = time();
if (!$error && isset($_SESSION['owner_notice'])) {
  $notice = (string)$_SESSION['owner_notice'];
  unset($_SESSION['owner_notice']);
} elseif (!$error && isset($_GET['signedout'])) {
  $notice = 'You are signed out.';
}

$feedbackConfigPath = __DIR__ . DIRECTORY_SEPARATOR . 'filmx-feedback-config.php';
$feedbackConfig = null;
if (is_file($feedbackConfigPath) && is_readable($feedbackConfigPath)) {
  if (!defined('FILMX_FEEDBACK_CONFIG_ACCESS')) define('FILMX_FEEDBACK_CONFIG_ACCESS', true);
  $feedbackConfig = require $feedbackConfigPath;
}
$database = is_array($feedbackConfig) ? ownerDatabase($feedbackConfig) : null;
$summary = array('title_open' => 0, 'play_click' => 0, 'total' => 0);
$topTitles = array();
$recentActivity = array();
$feedback = array();
$dashboardError = '';

if (!$database) {
  $dashboardError = 'The shared feedback database is unavailable. Check the private server configuration.';
} else {
  require_once __DIR__ . DIRECTORY_SEPARATOR . 'feedback-schema.php';
  if (!ensureFeedbackSchema($database)) {
    $dashboardError = 'Feedback storage could not be prepared.';
  }
  if (!$dashboardError && $_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['update_feedback_status'])) {
    $referenceCode = isset($_POST['reference_code']) ? trim((string)$_POST['reference_code']) : '';
    $feedbackStatus = isset($_POST['status']) ? trim((string)$_POST['status']) : '';
    if (!preg_match('/^FX-[A-F0-9]{16}$/', $referenceCode) ||
        !in_array($feedbackStatus, array('new', 'reviewing', 'resolved'), true)) {
      $error = 'Choose a valid feedback status and try again.';
    } else {
      $statusStatement = $database->prepare('UPDATE `feedback_submissions` SET `status` = ? WHERE `reference_code` = ?');
      if (!$statusStatement) {
        error_log('FilmX owner dashboard status update preparation failed: ' . $database->errno);
        $error = 'Feedback status could not be saved.';
      } elseif (!$statusStatement->bind_param('ss', $feedbackStatus, $referenceCode) ||
          !$statusStatement->execute()) {
        error_log('FilmX owner dashboard status update failed: ' . $statusStatement->errno);
        $statusStatement->close();
        $error = 'Feedback status could not be saved.';
      } else {
        $statusStatement->close();
        $database->close();
        $_SESSION['owner_notice'] = 'Feedback status saved.';
        ownerRedirect();
      }
    }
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
    error_log('FilmX owner dashboard activity table setup failed: ' . $database->errno);
    $dashboardError = 'The activity table could not be prepared.';
  } else {
    $summaryRows = ownerReadRows($database,
      "SELECT COUNT(*) AS total,
        COALESCE(SUM(`event` = 'title_open'), 0) AS title_open,
        COALESCE(SUM(`event` = 'play_click'), 0) AS play_click
       FROM `film_activity_events`
       WHERE `created_at` >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY)");
    if ($summaryRows === false) {
      $dashboardError = 'Activity summary could not be loaded.';
    } else {
      $summary = array_merge($summary, $summaryRows[0]);
      $topTitles = ownerReadRows($database,
        "SELECT `media_id`, `media_type`, `title`,
          SUM(`event` = 'title_open') AS opens,
          SUM(`event` = 'play_click') AS play_clicks
         FROM `film_activity_events`
         WHERE `created_at` >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY)
         GROUP BY `media_id`, `media_type`, `title`
         ORDER BY play_clicks DESC, opens DESC
         LIMIT 20");
      $recentActivity = ownerReadRows($database,
        "SELECT `event`, `media_type`, `title`, `created_at`
         FROM `film_activity_events`
         ORDER BY `created_at` DESC
         LIMIT 30");
      if ($topTitles === false || $recentActivity === false) {
        $dashboardError = 'Activity details could not be loaded.';
      }
    }
  }

  if (!$dashboardError) {
    $feedbackRows = ownerReadRows($database,
      "SELECT `reference_code`, `status`, `client`, `client_version`, `type`, `name`, `email`, `title`, `rating`, `message`, `created_at`
       FROM `feedback_submissions`
       ORDER BY `created_at` DESC
       LIMIT 50");
    if ($feedbackRows === false) $dashboardError = 'Feedback entries could not be loaded.';
    else $feedback = $feedbackRows;
  }
  $database->close();
}

ownerPageStart('Dashboard');
echo '<header class="card"><form class="inline" method="post" action="owner.php" style="float:right">' .
  '<input type="hidden" name="csrf" value="' . ownerHtml($csrf) . '">' .
  '<button class="secondary" type="submit" name="logout" value="1">Sign out</button></form>' .
  '<h1>FilmX owner dashboard</h1><p class="muted">Feedback and anonymous activity; last 30 days for title metrics.</p></header>';
if ($notice !== '') echo '<p class="card" role="status">' . ownerHtml($notice) . '</p>';
if ($error !== '') echo '<p class="card error" role="alert">' . ownerHtml($error) . '</p>';
if ($dashboardError !== '') echo '<p class="card error" role="alert">' . ownerHtml($dashboardError) . '</p>';

echo '<section class="card"><h2>Anonymous title activity</h2>' .
  '<p class="muted">Only users who opted in are counted. FilmX records title pages opened and Play pages opened; external playback means actual viewing or completion cannot be confirmed. No viewer identity or IP address is stored in this activity table.</p>' .
  '<div class="grid">' .
  '<div class="metric"><strong>' . ownerHtml($summary['title_open']) . '</strong><span>Title pages opened</span></div>' .
  '<div class="metric"><strong>' . ownerHtml($summary['play_click']) . '</strong><span>Play pages opened</span></div>' .
  '<div class="metric"><strong>' . ownerHtml($summary['total']) . '</strong><span>Total events</span></div>' .
  '</div></section>';

echo '<section class="card"><h2>Most opened titles</h2>';
if (!$topTitles) echo '<p class="muted">No opted-in title activity recorded yet.</p>';
else {
  echo '<div class="table-wrap"><table><thead><tr><th>Title</th><th>Type</th><th>Detail opens</th><th>Play opens</th></tr></thead><tbody>';
  foreach ($topTitles as $row) {
    echo '<tr><td>' . ownerHtml($row['title']) . '</td><td>' .
      ownerHtml($row['media_type'] === 'tv' ? 'TV' : 'Movie') . '</td><td>' .
      ownerHtml($row['opens']) . '</td><td>' . ownerHtml($row['play_clicks']) . '</td></tr>';
  }
  echo '</tbody></table></div>';
}
echo '</section><section class="card"><h2>Recent activity</h2>';
if (!$recentActivity) echo '<p class="muted">No opted-in activity recorded yet.</p>';
else {
  echo '<div class="table-wrap"><table><thead><tr><th>When</th><th>Action</th><th>Title</th><th>Type</th></tr></thead><tbody>';
  foreach ($recentActivity as $row) {
    echo '<tr><td>' . ownerHtml($row['created_at']) . '</td><td>' .
      ownerHtml($row['event'] === 'play_click' ? 'Play opened' : 'Title opened') . '</td><td>' .
      ownerHtml($row['title']) . '</td><td>' . ownerHtml($row['media_type'] === 'tv' ? 'TV' : 'Movie') . '</td></tr>';
  }
  echo '</tbody></table></div>';
}
echo '</section><section class="card"><h2>Latest feedback</h2>';
if (!$feedback) echo '<p class="muted">No feedback submissions found yet.</p>';
else {
  foreach ($feedback as $row) {
    echo '<article class="card"><h3>' . ownerHtml($row['type']) .
      ($row['title'] !== '' ? ' · ' . ownerHtml($row['title']) : '') . '</h3>' .
      '<p class="muted">' . ownerHtml($row['created_at']) . ' · ' .
      ownerHtml($row['name'] !== '' ? $row['name'] : 'Anonymous') .
      ($row['rating'] ? ' · Rating ' . ownerHtml($row['rating']) . '/5' : '') . '</p>' .
      '<p class="muted">Reference: ' . ownerHtml($row['reference_code']) .
      ($row['client'] !== '' ? ' · Reported from ' . ownerHtml(
        $row['client'] === 'android-tv' ? 'Android TV' :
          ($row['client'] === 'android' ? 'Android phone/tablet' : 'Desktop')
      ) .
        ' ' . ownerHtml($row['client_version']) : '') . '</p>' .
      '<p class="message">' . ownerHtml($row['message']) . '</p>' .
      ($row['email'] !== '' ? '<p><a href="mailto:' . ownerHtml($row['email']) . '">' .
        ownerHtml($row['email']) . '</a></p>' : '') .
      '<form method="post" action="owner.php"><input type="hidden" name="csrf" value="' .
        ownerHtml($csrf) . '"><input type="hidden" name="reference_code" value="' .
        ownerHtml($row['reference_code']) . '"><label for="status-' . ownerHtml($row['reference_code']) .
        '">Status<select id="status-' . ownerHtml($row['reference_code']) .
        '" name="status"><option value="new"' . ($row['status'] === 'new' ? ' selected' : '') .
        '>New</option><option value="reviewing"' . ($row['status'] === 'reviewing' ? ' selected' : '') .
        '>Reviewing</option><option value="resolved"' . ($row['status'] === 'resolved' ? ' selected' : '') .
        '>Resolved</option></select></label><button type="submit" name="update_feedback_status" value="1">Save status</button></form></article>';
  }
}
echo '</section>';
ownerPageEnd();
