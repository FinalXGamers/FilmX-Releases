<?php

function feedbackSchemaColumns($database) {
  $result = $database->query("SHOW COLUMNS FROM `feedback_submissions`");
  if (!$result) {
    error_log('FilmX feedback schema lookup failed: ' . $database->errno);
    return false;
  }
  $columns = array();
  while ($column = $result->fetch_assoc()) $columns[$column['Field']] = $column;
  $result->free();
  return $columns;
}

function feedbackSchemaIndexExists($database, $indexName) {
  $result = $database->query("SHOW INDEX FROM `feedback_submissions`");
  if (!$result) {
    error_log('FilmX feedback index lookup failed: ' . $database->errno);
    return false;
  }
  $exists = false;
  while ($index = $result->fetch_assoc()) {
    if ($index['Key_name'] === $indexName) $exists = true;
  }
  $result->free();
  return $exists;
}

function ensureFeedbackSchema($database) {
  $createTable = "CREATE TABLE IF NOT EXISTS `feedback_submissions` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `reference_code` CHAR(19) NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'new',
    `client` VARCHAR(20) NOT NULL DEFAULT '',
    `client_version` VARCHAR(32) NOT NULL DEFAULT '',
    `type` VARCHAR(20) NOT NULL,
    `name` VARCHAR(40) NOT NULL DEFAULT '',
    `email` VARCHAR(254) NOT NULL,
    `title` VARCHAR(90) NOT NULL DEFAULT '',
    `rating` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `message` TEXT NOT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_feedback_reference_code` (`reference_code`),
    KEY `idx_feedback_created_at` (`created_at`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";
  if (!$database->query($createTable)) {
    error_log('FilmX feedback table setup failed: ' . $database->errno);
    return false;
  }

  $columns = feedbackSchemaColumns($database);
  if ($columns === false) return false;
  $migrations = array(
    'reference_code' => "ALTER TABLE `feedback_submissions` ADD COLUMN `reference_code` CHAR(19) NULL DEFAULT NULL AFTER `id`",
    'status' => "ALTER TABLE `feedback_submissions` ADD COLUMN `status` VARCHAR(16) NOT NULL DEFAULT 'new' AFTER `reference_code`",
    'client' => "ALTER TABLE `feedback_submissions` ADD COLUMN `client` VARCHAR(20) NOT NULL DEFAULT '' AFTER `status`",
    'client_version' => "ALTER TABLE `feedback_submissions` ADD COLUMN `client_version` VARCHAR(32) NOT NULL DEFAULT '' AFTER `client`"
  );
  foreach ($migrations as $columnName => $migration) {
    if (isset($columns[$columnName])) continue;
    if (!$database->query($migration)) {
      $columns = feedbackSchemaColumns($database);
      if ($columns === false || !isset($columns[$columnName])) {
        error_log('FilmX feedback schema migration failed for ' . $columnName . ': ' . $database->errno);
        return false;
      }
    } else {
      $columns = feedbackSchemaColumns($database);
      if ($columns === false) return false;
    }
  }

  if (!$database->query("UPDATE `feedback_submissions`
    SET `reference_code` = CONCAT('FX-', UPPER(LPAD(HEX(`id`), 16, '0')))
    WHERE `reference_code` IS NULL OR `reference_code` = ''")) {
    error_log('FilmX feedback reference migration failed: ' . $database->errno);
    return false;
  }

  $columns = feedbackSchemaColumns($database);
  if ($columns === false) return false;
  if (isset($columns['reference_code']) && $columns['reference_code']['Null'] === 'YES' &&
      !$database->query("ALTER TABLE `feedback_submissions` MODIFY COLUMN `reference_code` CHAR(19) NOT NULL")) {
    error_log('FilmX feedback reference constraint migration failed: ' . $database->errno);
    return false;
  }

  if (!feedbackSchemaIndexExists($database, 'uq_feedback_reference_code') &&
      !$database->query("ALTER TABLE `feedback_submissions` ADD UNIQUE KEY `uq_feedback_reference_code` (`reference_code`)")) {
    if (!feedbackSchemaIndexExists($database, 'uq_feedback_reference_code')) {
      error_log('FilmX feedback reference index migration failed: ' . $database->errno);
      return false;
    }
  }
  return true;
}
