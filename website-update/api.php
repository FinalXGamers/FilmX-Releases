<?php
$KEY = '1e8f960cfd31b6ff2529c78a0d6d084c';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Cache-Control: public, max-age=1800');

$path = isset($_GET['path']) ? $_GET['path'] : '/trending/movie/week';
$path = '/' . ltrim($path, '/');

$qs = $_GET;
unset($qs['path']);
$qs['api_key'] = $KEY;
if (!isset($qs['language'])) $qs['language'] = 'en-US';

$url = 'https://api.themoviedb.org/3' . $path . '?' . http_build_query($qs);

$cacheFile = sys_get_temp_dir() . '/fmx_' . md5($url) . '.json';
if (is_file($cacheFile) && (time() - filemtime($cacheFile)) < 1800) {
  readfile($cacheFile);
  exit;
}

$ch = curl_init($url);
curl_setopt_array($ch, array(
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_TIMEOUT => 12,
  CURLOPT_FOLLOWLOCATION => true
));
$body = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($body === false) {
  http_response_code(502);
  echo '{"error":"upstream failed"}';
  exit;
}

http_response_code($code ?: 502);
@file_put_contents($cacheFile, $body);
echo $body;
