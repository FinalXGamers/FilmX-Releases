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

function sendFeedbackAutoReply($config, $type, $name, $email, $referenceCode) {
  $autoloadPath = __DIR__ . DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR . 'autoload.php';
  if (!is_file($autoloadPath) || !is_readable($autoloadPath)) {
    error_log('FilmX feedback auto-reply could not load PHPMailer.');
    return false;
  }

  $requiredSettings = array('smtpHost', 'smtpPort', 'smtpUsername', 'smtpPassword', 'smtpFromEmail', 'smtpFromName');
  foreach ($requiredSettings as $setting) {
    if (!isset($config[$setting]) || trim((string)$config[$setting]) === '') {
      error_log('FilmX feedback auto-reply is missing SMTP configuration: ' . $setting);
      return false;
    }
  }
  if (!filter_var($config['smtpFromEmail'], FILTER_VALIDATE_EMAIL) ||
      !filter_var($config['smtpUsername'], FILTER_VALIDATE_EMAIL) ||
      !isset($config['autoReplyTemplates']) || !is_array($config['autoReplyTemplates']) ||
      !isset($config['autoReplyTemplates'][$type])) {
    error_log('FilmX feedback auto-reply configuration is invalid.');
    return false;
  }

  require_once $autoloadPath;
  if (!class_exists('\PHPMailer\PHPMailer\PHPMailer')) {
    error_log('FilmX feedback auto-reply could not initialize PHPMailer.');
    return false;
  }

  $messageName = $name !== '' ? $name : 'there';
  $subjectByType = array(
    'Review' => 'Thanks for your FilmX review',
    'Suggestion' => 'Thanks for your FilmX suggestion',
    'Bug report' => 'We received your FilmX bug report'
  );
  try {
    $mailer = new \PHPMailer\PHPMailer\PHPMailer(true);
    $mailer->isSMTP();
    $mailer->Host = trim((string)$config['smtpHost']);
    $mailer->SMTPAuth = true;
    $mailer->Username = trim((string)$config['smtpUsername']);
    $mailer->Password = preg_replace('/\s+/', '', (string)$config['smtpPassword']);
    $mailer->SMTPSecure = \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
    $mailer->Port = (int)$config['smtpPort'];
    $mailer->CharSet = 'UTF-8';
    $mailer->setFrom(trim((string)$config['smtpFromEmail']), trim((string)$config['smtpFromName']));
    $mailer->addAddress($email, $name);
    $mailer->Subject = $subjectByType[$type];
    $mailer->isHTML(false);
    $mailer->Body = str_replace('[Name]', $messageName, (string)$config['autoReplyTemplates'][$type]) .
      "\n\nReference code: " . $referenceCode;
    return $mailer->send();
  } catch (\PHPMailer\PHPMailer\Exception $exception) {
    error_log('FilmX feedback auto-reply failed: ' .
      (isset($mailer) ? $mailer->ErrorInfo : $exception->getMessage()));
    return false;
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
      :root {
        color-scheme: dark;
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #090b12;
        color: #f5f6fa;
      }
      * { box-sizing: border-box; }
      body {
        display: grid;
        min-height: 100vh;
        margin: 0;
        padding: 30px 16px;
        background:
          radial-gradient(ellipse at 50% -18%, rgba(124, 92, 255, .22), transparent 52%),
          #090b12;
      }
      .feedback-shell { width: min(100%, 680px); margin: auto; }
      .feedback-hero { display: flex; align-items: center; gap: 14px; margin: 0 0 18px; }
      .feedback-mark {
        display: grid;
        width: 52px;
        height: 52px;
        flex: 0 0 auto;
        place-items: center;
        border: 1px solid rgba(124, 92, 255, .42);
        border-radius: 16px;
        background: linear-gradient(145deg, rgba(124, 92, 255, .2), rgba(34, 211, 238, .1));
        box-shadow: 0 8px 26px rgba(0, 0, 0, .28);
      }
      .feedback-mark img { width: 30px; height: 30px; }
      .eyebrow { color: #76d9ed; font-size: .69rem; font-weight: 750; letter-spacing: .16em; }
      h1 { margin: 3px 0 4px; font-size: clamp(1.55rem, 5vw, 2rem); letter-spacing: -.045em; }
      .feedback-hero p { color: #a9adbb; font-size: .92rem; line-height: 1.5; }
      .feedback-card {
        overflow: hidden;
        border: 1px solid #272d3d;
        border-radius: 18px;
        background: linear-gradient(150deg, rgba(21, 25, 38, .98), rgba(13, 16, 25, .98));
        box-shadow: 0 24px 70px rgba(0, 0, 0, .38);
      }
      .card-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        padding: 22px 24px 18px;
        border-bottom: 1px solid #252b3a;
      }
      h2 { margin: 0; font-size: 1.05rem; letter-spacing: -.02em; }
      .type-description { margin: 6px 0 0; color: #929caf; font-size: .83rem; line-height: 1.5; }
      .type-badge {
        flex: 0 0 auto;
        padding: 5px 9px;
        border: 1px solid rgba(34, 211, 238, .23);
        border-radius: 999px;
        background: rgba(34, 211, 238, .08);
        color: #8de5f2;
        font-size: .7rem;
        font-weight: 650;
      }
      form { display: grid; gap: 17px; padding: 22px 24px 24px; }
      .field-grid, .review-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
      .review-fields[hidden] { display: none; }
      .field { display: grid; min-width: 0; gap: 7px; }
      .field-label { color: #d9deea; font-size: .82rem; font-weight: 620; }
      .field-label small { margin-left: 5px; color: #7f899e; font-size: .72rem; font-weight: 450; }
      .required { color: #73dced; }
      input, select, textarea {
        width: 100%;
        min-height: 46px;
        padding: 11px 13px;
        border: 1px solid #343b50;
        border-radius: 10px;
        background: #10141f;
        color: #f5f6fa;
        font: inherit;
        font-size: .9rem;
        transition: border-color .16s ease, box-shadow .16s ease, background .16s ease;
      }
      input::placeholder, textarea::placeholder { color: #707a8e; }
      input:hover, select:hover, textarea:hover { border-color: #4a536c; }
      input:focus, select:focus, textarea:focus {
        outline: none;
        border-color: #8270ff;
        background: #131827;
        box-shadow: 0 0 0 3px rgba(124, 92, 255, .18);
      }
      select { cursor: pointer; }
      textarea { min-height: 150px; resize: vertical; line-height: 1.55; }
      .message-hint { margin-top: -10px; color: #7f899e; font-size: .73rem; }
      .email-hint { margin: -10px 0 0; color: #7f899e; font-size: .73rem; line-height: 1.45; }
      .form-actions { display: flex; justify-content: flex-end; gap: 10px; padding-top: 2px; }
      button {
        min-height: 44px;
        border: 1px solid transparent;
        border-radius: 10px;
        padding: 10px 17px;
        background: linear-gradient(100deg, #795dff, #3cb9d4);
        color: #fff;
        font: inherit;
        font-size: .87rem;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 5px 18px rgba(89, 92, 235, .2);
        transition: transform .14s ease, filter .14s ease;
      }
      button:hover { filter: brightness(1.08); transform: translateY(-1px); }
      button:active { transform: translateY(0); }
      button.secondary {
        border-color: #343b50;
        background: #191e2b;
        color: #c3cada;
        box-shadow: none;
      }
      button.secondary:hover { border-color: #4a536c; background: #202638; }
      button:disabled { opacity: .62; cursor: wait; transform: none; }
      #status { min-height: 0; margin: -4px 0 0; font-size: .84rem; line-height: 1.5; }
      #status.error, #status.success { padding: 11px 13px; border: 1px solid; border-radius: 10px; }
      #status.error { border-color: rgba(255, 142, 152, .3); background: rgba(255, 142, 152, .08); color: #ff9ea7; }
      #status.success { border-color: rgba(135, 224, 177, .3); background: rgba(135, 224, 177, .08); color: #87e0b1; }
      @media (max-width: 540px) {
        body { padding: 20px 12px; }
        .feedback-mark { width: 46px; height: 46px; border-radius: 14px; }
        .card-head { padding: 19px 17px 15px; }
        form { gap: 15px; padding: 18px 17px 20px; }
        .field-grid, .review-fields { grid-template-columns: 1fr; }
        .form-actions { flex-direction: column-reverse; }
        .form-actions button { width: 100%; }
      }
    </style>
  </head>
  <body>
    <main class="feedback-shell">
      <header class="feedback-hero">
        <div class="feedback-mark"><img src="assets/logo-mark.svg" alt=""></div>
        <div>
          <span class="eyebrow">FILMX SUPPORT</span>
          <h1>We’re listening.</h1>
          <p>Share a thought, a review, or something we should fix.</p>
        </div>
      </header>
      <section class="feedback-card" aria-labelledby="form-title">
        <div class="card-head">
          <div>
            <h2 id="form-title">Send feedback</h2>
            <p class="type-description" id="type-description">Tell us what you’d like to see in FilmX.</p>
          </div>
          <span class="type-badge" id="type-badge">Suggestion</span>
        </div>
      <form id="feedback-form">
        <div class="field-grid">
        <label class="field" for="feedback-type"><span class="field-label">What is this about?</span>
          <select name="type" id="feedback-type" required>
            <option>Suggestion</option><option>Review</option><option>Bug report</option>
          </select>
        </label>
        <label class="field" for="feedback-name"><span class="field-label">Your name <small>Optional</small></span>
          <input name="name" id="feedback-name" maxlength="40" autocomplete="name" placeholder="Name or handle">
        </label>
        </div>
        <label class="field" for="feedback-email">
          <span class="field-label">Reply email <small id="email-required" class="required">Required</small><small id="email-optional" hidden>Optional for reviews</small></span>
          <input name="email" id="feedback-email" type="email" maxlength="254" autocomplete="email" placeholder="you@example.com" required>
        </label>
        <p class="email-hint">If you provide an email, we’ll send an automatic acknowledgement about this feedback.</p>
        <p class="email-hint" id="app-context-note" hidden>For bug reports, FilmX includes this app edition and version. No device ID is sent.</p>
        <div class="review-fields" id="review-fields" hidden>
          <label class="field" for="feedback-title"><span class="field-label">Film or show <small>Optional</small></span>
            <input name="title" id="feedback-title" maxlength="90" placeholder="What did you watch?">
          </label>
          <label class="field" for="feedback-rating"><span class="field-label">Your rating <span class="required">*</span></span>
            <select name="rating" id="feedback-rating">
            <option value="" selected disabled>Choose a rating</option>
            <option value="5">5 — Excellent</option><option value="4">4 — Good</option>
            <option value="3">3 — Okay</option><option value="2">2 — Weak</option><option value="1">1 — Bad</option>
          </select>
          </label>
        </div>
        <label class="field" for="feedback-message"><span class="field-label">Message <span class="required">*</span></span>
          <textarea name="message" id="feedback-message" minlength="5" maxlength="1000" required placeholder="Add a few details so we can understand your feedback."></textarea>
        </label>
        <p class="message-hint">Please write at least 5 characters.</p>
        <div class="form-actions">
          <button id="back" class="secondary" type="button">Back to FilmX</button>
          <button id="submit" type="submit">Send feedback</button>
        </div>
        <p id="status" role="status" aria-live="polite"></p>
      </form>
      </section>
    </main>
    <script>
      (function () {
        var form = document.getElementById('feedback-form');
        var button = document.getElementById('submit');
        var back = document.getElementById('back');
        var status = document.getElementById('status');
        var type = document.getElementById('feedback-type');
        var email = document.getElementById('feedback-email');
        var reviewFields = document.getElementById('review-fields');
        var rating = document.getElementById('feedback-rating');
        var typeDescription = document.getElementById('type-description');
        var typeBadge = document.getElementById('type-badge');
        var historySteps = <?php echo $historySteps; ?>;
        function hashParameter(name) {
          var parts = location.hash.replace(/^#/, '').split('&');
          for (var index = 0; index < parts.length; index += 1) {
            var pair = parts[index].split('=');
            if (pair[0] === name) {
              try { return decodeURIComponent(pair.slice(1).join('=')); }
              catch (error) { return ''; }
            }
          }
          return '';
        }
        var feedbackClient = hashParameter('client');
        var feedbackClientVersion = hashParameter('version');
        if (['android', 'android-tv', 'desktop'].indexOf(feedbackClient) === -1 ||
            !/^[0-9]{1,3}(?:\.[0-9]{1,3}){1,2}$/.test(feedbackClientVersion)) {
          feedbackClient = '';
          feedbackClientVersion = '';
        }

        back.addEventListener('click', function () {
          if (history.length > historySteps) history.go(-historySteps);
        });

        function updateTypeFields() {
          var isReview = type.value === 'Review';
          reviewFields.hidden = !isReview;
          rating.required = isReview;
          email.required = !isReview;
          document.getElementById('email-required').hidden = !email.required;
          document.getElementById('email-optional').hidden = email.required;
          typeBadge.textContent = type.value;
          document.getElementById('app-context-note').hidden =
            type.value !== 'Bug report' || feedbackClient === '';
          typeDescription.textContent = isReview
            ? 'Rate a film or show you’ve watched.'
            : type.value === 'Bug report'
              ? 'Describe the issue so we can investigate.'
              : 'Tell us what you’d like to see in FilmX.';
        }
        type.addEventListener('change', updateTypeFields);
        updateTypeFields();

        form.addEventListener('submit', async function (event) {
          event.preventDefault();
          var fields = new FormData(form);
          var payload = {
            type: type.value,
            name: String(fields.get('name') || '').trim(),
            email: String(fields.get('email') || '').trim(),
            message: String(fields.get('message') || '').trim()
          };
          if (payload.type === 'Bug report' && feedbackClient) {
            payload.client = feedbackClient;
            payload.clientVersion = feedbackClientVersion;
          }
          if (payload.type === 'Review') {
            payload.title = String(fields.get('title') || '').trim();
            payload.rating = String(fields.get('rating') || '').trim();
          }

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
            status.textContent = 'Feedback received. Reference code: ' + result.referenceCode + '. Returning to FilmX…';
            button.textContent = 'Sent';
            setTimeout(function () {
              if (history.length > historySteps) history.go(-historySteps);
              else status.textContent = 'Feedback received. Reference code: ' + result.referenceCode + '. You can return to FilmX now.';
            }, 6000);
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
$client = isset($input['client']) && is_string($input['client']) ? trim($input['client']) : '';
$clientVersion = isset($input['clientVersion']) && is_string($input['clientVersion'])
  ? trim($input['clientVersion'])
  : '';
$allowedClients = array('android', 'android-tv', 'desktop');
if ($type !== 'Bug report' || $client === '') {
  $client = '';
  $clientVersion = '';
} elseif (!in_array($client, $allowedClients, true) ||
    !preg_match('/^[0-9]{1,3}(?:\.[0-9]{1,3}){1,2}$/', $clientVersion)) {
  $client = '';
  $clientVersion = '';
}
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
require_once __DIR__ . DIRECTORY_SEPARATOR . 'feedback-schema.php';
if (!ensureFeedbackSchema($database)) {
  $database->close();
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback storage is temporarily unavailable.'));
}
$statement = $database->prepare('INSERT INTO `feedback_submissions` (`reference_code`, `status`, `client`, `client_version`, `type`, `name`, `email`, `title`, `rating`, `message`) VALUES (?, \'new\', ?, ?, ?, ?, ?, ?, ?, ?)');
if (!$statement) {
  error_log('FilmX feedback insert preparation failed: ' . $database->errno);
  $database->close();
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback storage is temporarily unavailable.'));
}
$ratingValue = $type === 'Review' ? (int)$rating : 0;
try {
  $referenceCode = 'FX-' . strtoupper(bin2hex(random_bytes(8)));
} catch (Exception $exception) {
  error_log('FilmX feedback reference generation failed: ' . $exception->getMessage());
  $statement->close();
  $database->close();
  releaseRateLock($rateFile);
  respond(503, array('error' => 'Feedback could not be submitted. Please try again later.'));
}
if (!$statement->bind_param('sssssssis', $referenceCode, $client, $clientVersion, $type, $name, $email, $title, $ratingValue, $message) ||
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
$autoReplySent = $email !== '' ? sendFeedbackAutoReply($feedbackConfig, $type, $name, $email, $referenceCode) : false;
respond(200, array('ok' => true, 'referenceCode' => $referenceCode, 'autoReplySent' => $autoReplySent));
