<?php
declare(strict_types=1);

namespace KptApi;

function b64urlEncode(string $data): string {
  return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function b64urlDecode(string $data): string {
  $padLen = 4 - (strlen($data) % 4);
  if ($padLen < 4) $data .= str_repeat('=', $padLen);
  return base64_decode(strtr($data, '-_', '+/')) ?: '';
}

function jwtSign(array $payload, string $secret): string {
  $header = ['alg' => 'HS256', 'typ' => 'JWT'];
  $h = b64urlEncode(json_encode($header));
  $p = b64urlEncode(json_encode($payload));
  $sig = hash_hmac('sha256', $h . '.' . $p, $secret, true);
  return $h . '.' . $p . '.' . b64urlEncode($sig);
}

function jwtVerify(string $token, string $secret): ?array {
  $parts = explode('.', $token);
  if (count($parts) !== 3) return null;
  [$h, $p, $s] = $parts;
  $sig = b64urlDecode($s);
  $expected = hash_hmac('sha256', $h . '.' . $p, $secret, true);
  if (!hash_equals($expected, $sig)) return null;
  $payload = json_decode(b64urlDecode($p), true);
  if (!is_array($payload)) return null;
  if (isset($payload['exp']) && is_numeric($payload['exp']) && time() > (int) $payload['exp']) return null;
  return $payload;
}

