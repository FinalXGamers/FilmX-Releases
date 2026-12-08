<?php
if (!defined('FILMX_FEEDBACK_CONFIG_ACCESS')) {
    http_response_code(404);
    exit;
}

return array(
    'mysqlHost' => 'YOUR_MYSQL_HOST',
    'mysqlDatabase' => 'YOUR_DATABASE_NAME',
    'mysqlUsername' => 'YOUR_MYSQL_USERNAME',
    'mysqlPassword' => 'YOUR_MYSQL_PASSWORD',
    'smtpHost' => 'smtp.gmail.com',
    'smtpPort' => 587,
    'smtpUsername' => 'YOUR_FILMX_GMAIL_ADDRESS',
    'smtpPassword' => 'YOUR_GOOGLE_APP_PASSWORD',
    'smtpFromEmail' => 'YOUR_FILMX_GMAIL_ADDRESS',
    'smtpFromName' => 'FilmX Support',
    'autoReplyTemplates' => array(
        'Review' => "Dear [Name],\nThank you for sharing your review. We appreciate you taking the time to rate FilmX and share your experience. Your feedback helps us continue improving the service.\nKind regards,\nFilmX Support",
        'Suggestion' => "Dear [Name],\nThank you for sharing your suggestion. We appreciate your thoughtful feedback and will consider it as we continue to improve FilmX.\nKind regards,\nFilmX Support",
        'Bug report' => "Dear [Name],\nThank you for bringing this issue to our attention. We apologize for the inconvenience. Our team is actively investigating the report and working toward a resolution. We will share an update when further information is available.\nKind regards,\nFilmX Support"
    )
);
