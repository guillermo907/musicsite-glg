#!/usr/bin/env bash

set -euo pipefail

base_url="${HOSTGATOR_BASE_URL:-http://127.0.0.1:8088}"
base_url="${base_url%/}"
temp_root="$(mktemp -d "${TMPDIR:-/tmp}/glg-hostgator-smoke.XXXXXX")"
cleanup() { rm -rf "$temp_root"; }
trap cleanup EXIT

curl --fail --silent --show-error "$base_url/" >/dev/null
curl --fail --silent --show-error "$base_url/admin/" >/dev/null
curl --fail --silent --show-error "$base_url/api/health" | grep -q '"ok":true'
curl --fail --silent --show-error "$base_url/api/public/content" | grep -q '"content"'

curl --fail --silent --show-error --dump-header "$temp_root/theme-headers.txt" \
  --output "$temp_root/theme.css" "$base_url/api/public/theme.css"
grep -qi '^Content-Type: text/css; charset=utf-8' "$temp_root/theme-headers.txt"
grep -qi '^Cache-Control: public, no-cache, must-revalidate' "$temp_root/theme-headers.txt"
if grep -qi '^Set-Cookie:' "$temp_root/theme-headers.txt"; then
  echo "Public theme CSS unexpectedly started an authenticated session." >&2
  exit 1
fi
grep -q '^html:root {' "$temp_root/theme.css"
grep -q -- '--theme-border-width:' "$temp_root/theme.css"
if grep -q -- '--theme-admin-border-width:' "$temp_root/theme.css"; then
  echo "Public theme CSS exposed the admin-only border token." >&2
  exit 1
fi
theme_etag="$(sed -n 's/^ETag: //Ip' "$temp_root/theme-headers.txt" | tr -d '\r' | head -n 1)"
if [[ -z "$theme_etag" ]]; then
  echo "Public theme CSS did not return an ETag." >&2
  exit 1
fi
theme_304="$(curl --silent --show-error --output "$temp_root/theme-304.css" --write-out '%{http_code}' \
  -H "If-None-Match: $theme_etag" "$base_url/api/public/theme.css")"
if [[ "$theme_304" != "304" || -s "$temp_root/theme-304.css" ]]; then
  echo "Public theme CSS revalidation did not return an empty 304 response." >&2
  exit 1
fi

unauthorized_status="$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' \
  "$base_url/api/analytics/data?startDate=2026-01-01T00%3A00%3A00.000Z&endDate=2026-01-01T23%3A59%3A59.999Z")"
if [[ "$unauthorized_status" != "401" ]]; then
  echo "Expected protected analytics data to return 401; received $unauthorized_status." >&2
  exit 1
fi

timestamp="$(date -u +%Y-%m-%dT%H:%M:%S.000Z)"
visitor="fp_http_smoke_$(date -u +%s)"
tracking_response="$(curl --fail --silent --show-error \
  -H 'Content-Type: application/json' \
  --data "{\"events\":[{\"visitorId\":\"$visitor\",\"timestamp\":\"$timestamp\",\"page\":\"home\",\"eventType\":\"pageView\"},{\"visitorId\":\"$visitor\",\"timestamp\":\"$timestamp\",\"page\":\"home\",\"eventType\":\"timeSpent\",\"section\":\"hero\",\"duration\":1.5}]}" \
  "$base_url/api/analytics/track")"
if [[ "$tracking_response" != *'"ok":true'* ]]; then
  echo "Analytics HTTP smoke failed." >&2
  exit 1
fi

upload_status="$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' \
  -X POST "$base_url/api/admin/media")"
if [[ "$upload_status" != "401" ]]; then
  echo "Expected unauthenticated media upload to return 401; received $upload_status." >&2
  exit 1
fi

login_response="$(curl --fail --silent --show-error \
  --cookie-jar "$temp_root/cookies.txt" \
  -H 'Content-Type: application/json' \
  --data '{"email":"integration@example.com"}' \
  "$base_url/api/auth/local-test-login")"
csrf="$(printf '%s' "$login_response" | php -r '$v=json_decode(stream_get_contents(STDIN), true); echo is_string($v["csrfToken"] ?? null) ? $v["csrfToken"] : "";')"
if [[ -z "$csrf" ]]; then
  echo "Local integration login did not return a CSRF token." >&2
  exit 1
fi

analytics_day="$(date -u +%Y-%m-%d)"
admin_analytics_response="$(curl --fail --silent --show-error \
  --cookie "$temp_root/cookies.txt" \
  "$base_url/api/admin/analytics?startDate=${analytics_day}T00%3A00%3A00.000Z&endDate=${analytics_day}T23%3A59%3A59.999Z")"
printf '%s' "$admin_analytics_response" | php -r \
  '$v=json_decode(stream_get_contents(STDIN)); exit(is_object($v) && is_array($v->events ?? null) && is_object($v->visitorEmails ?? null) ? 0 : 1);' || {
  echo "Authenticated analytics response did not preserve its events-array/email-map JSON contract." >&2
  exit 1
}

wrong_csrf_status="$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' \
  --cookie "$temp_root/cookies.txt" \
  -H 'Content-Type: application/json' -H 'X-CSRF-Token: incorrect' \
  --data '{"enabled":true}' -X PATCH \
  "$base_url/api/admin/analytics/settings")"
if [[ "$wrong_csrf_status" != "403" ]]; then
  echo "Expected invalid CSRF to return 403; received $wrong_csrf_status." >&2
  exit 1
fi

curl --fail --silent --show-error "$base_url/api/public/content" >"$temp_root/content.json"
php -r '$v=json_decode(file_get_contents($argv[1]), true); $v["content"]["siteTitle"]="HostGator HTTP save test"; file_put_contents($argv[2], json_encode(["content"=>$v["content"]], JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE));' \
  "$temp_root/content.json" "$temp_root/content-request.json"
curl --fail --silent --show-error \
  --cookie "$temp_root/cookies.txt" -H "X-CSRF-Token: $csrf" -H 'Content-Type: application/json' \
  --data-binary "@$temp_root/content-request.json" -X PUT \
  "$base_url/api/admin/content" | grep -q '"ok":true'
curl --fail --silent --show-error "$base_url/api/public/content" | grep -q 'HostGator HTTP save test'

php -r 'file_put_contents($argv[1], base64_decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="));' \
  "$temp_root/smoke.png"
photo_response="$(curl --fail --silent --show-error \
  --cookie "$temp_root/cookies.txt" -H "X-CSRF-Token: $csrf" \
  -F 'title=HTTP smoke photo' -F "file=@$temp_root/smoke.png;type=image/png" \
  "$base_url/api/admin/media")"
if [[ "$photo_response" != *'"activeOnHomepage":false'* ]]; then
  echo "New photograph was not placed in the inactive pool." >&2
  exit 1
fi

printf '%s' '<?php echo "unsafe"; ?>' >"$temp_root/unsafe.php"
invalid_upload_status="$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' \
  --cookie "$temp_root/cookies.txt" -H "X-CSRF-Token: $csrf" \
  -F "file=@$temp_root/unsafe.php;type=application/x-httpd-php" \
  "$base_url/api/admin/media")"
if [[ "$invalid_upload_status" != "415" ]]; then
  echo "Expected executable upload to return 415; received $invalid_upload_status." >&2
  exit 1
fi

youtube_response="$(curl --fail --silent --show-error \
  --cookie "$temp_root/cookies.txt" -H "X-CSRF-Token: $csrf" -H 'Content-Type: application/json' \
  --data '{"url":"https://youtu.be/dQw4w9WgXcQ","title":"HTTP smoke performance"}' \
  "$base_url/api/admin/media/youtube")"
video_id="$(printf '%s' "$youtube_response" | php -r '$v=json_decode(stream_get_contents(STDIN), true); echo is_string($v["video"]["id"] ?? null) ? $v["video"]["id"] : "";')"
if [[ -z "$video_id" ]]; then
  echo "YouTube upload did not create a selected performance." >&2
  exit 1
fi
order_payload="$(printf '%s' "$video_id" | php -r '$id=stream_get_contents(STDIN); echo json_encode(["videoIds"=>[$id]]);')"
curl --fail --silent --show-error \
  --cookie "$temp_root/cookies.txt" -H "X-CSRF-Token: $csrf" -H 'Content-Type: application/json' \
  --data "$order_payload" -X PATCH "$base_url/api/admin/media/order" | grep -q '"ok":true'
curl --fail --silent --show-error "$base_url/api/public/content" | php -r '$v=json_decode(stream_get_contents(STDIN), true); exit(($v["content"]["videos"][0]["id"] ?? "") === $argv[1] ? 0 : 1);' "$video_id"

curl --fail --silent --show-error \
  --cookie "$temp_root/cookies.txt" -H "X-CSRF-Token: $csrf" -X POST \
  "$base_url/api/auth/logout" | grep -q '"ok":true'

echo "HostGator HTTP smoke tests passed."
