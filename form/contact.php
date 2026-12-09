<?php
/*
 * ART 346 contact form processor
 * ==============================
 * Each student drops a copy of the whole form/ folder into their own site
 * folder (https://students.moravianinteractive.com/fall2026/USERNAME/form/)
 * and puts their email address in contact-private/config.php. That copy of
 * this script then only accepts messages from pages in the same student folder.
 *
 * The contract: exactly four fields
 *     name      required   plain text
 *     email     required   a valid email address
 *     note      optional   the message
 *     website   must be EMPTY (hidden spam trap — name set in config)
 *
 * What happens to a submission, in order:
 *     1. Only POST (and the OPTIONS "preflight" browsers send first) allowed
 *     2. The sending website must be on the allowlist          (CORS)
 *     3. Work out WHICH student: every student shares one host, so we read
 *        the page address (Referer): /fall2026/jdoe/contact.html -> "jdoe"
 *     4. The body must be small and in a format we understand
 *     5. Hidden spam-trap field filled?  -> pretend success, throw it away
 *     6. Any field we don't know about?  -> reject
 *     7. Check each field
 *     8. Rate limit per visitor per student site
 *     9. Save one line to accepted.jsonl, then email a copy
 *
 * Every response is JSON:  {"ok": true}
 *                     or:  {"ok": false, "error": "...", "code": "...", "field": "..."}
 * A plain HTML form (no JavaScript) gets a small HTML page or a redirect instead.
 *
 * Treat everything in the request as hostile. Requires PHP 8.0+, no extensions
 * beyond the standard library.
 */

declare(strict_types=1);

// The config file lives in contact-private/ next to this script. That folder
// is inside the web root, so its .htaccess must block every web request to it.
// This path is fixed in code; nothing in the request can change which file gets loaded.
const CONFIG_FILE = __DIR__ . '/contact-private/config.php';

const KNOWN_FIELDS = ['name', 'email', 'note']; // plus the honeypot, from config

// Never show PHP errors to visitors; turn every warning into an exception
// so the catch block at the bottom handles it ("fail closed").
ini_set('display_errors', '0');
umask(0077);   // files we create (submissions, logs) are readable by our account only
set_error_handler(function (int $severity, string $message, string $file, int $line): bool {
    throw new ErrorException($message, 0, $severity, $file, $line);
});

// Thrown anywhere below to stop and send an error back to the browser.
// The message is always one of OUR fixed strings — never user input.
final class Reject extends Exception
{
    public int $status;
    public string $errorCode;
    public ?string $field;
    public string $logReason;

    public function __construct(int $status, string $code, string $message, ?string $field = null, string $logReason = '')
    {
        parent::__construct($message);
        $this->status    = $status;
        $this->errorCode = $code;
        $this->field     = $field;
        $this->logReason = $logReason !== '' ? $logReason : $code;
    }
}

$config = null;
$origin = '';
$site   = null;   // which student site sent this (set in step 3)

try {
    $config = load_config();
    $method = $_SERVER['REQUEST_METHOD'] ?? '';

    // ---- 0. Has the student put their email address in config.php? -------
    $to = (string) $config['to_email'];
    if (stripos($to, 'change-me') !== false || filter_var($to, FILTER_VALIDATE_EMAIL) === false
        || preg_match('/[\r\n]/', $to)) {
        throw new Reject(500, 'not_configured',
            'This contact form is not set up yet. Site owner: put your email address in ' .
            'contact-private/config.php (the to_email line), then upload that file again.');
    }

    // ---- 1. Method -------------------------------------------------------
    if ($method !== 'POST' && $method !== 'OPTIONS') {
        header('Allow: POST, OPTIONS');
        throw new Reject(405, 'method_not_allowed', 'This address only accepts form submissions (POST).');
    }

    // ---- 2. Origin / CORS -----------------------------------------------
    $origin = normalize_origin($_SERVER['HTTP_ORIGIN'] ?? '');
    if ($origin === '') {
        throw new Reject(403, 'origin_missing',
            'No Origin header. Submit from a web page, or add -H "Origin: https://your-site" when testing with curl.');
    }
    if (!origin_allowed($origin, $config)) {
        throw new Reject(403, 'origin_not_allowed',
            'This website is not on the allowlist for the ART 346 contact form. Send your instructor your site\'s exact address.');
    }
    send_cors_headers($origin);

    if ($method === 'OPTIONS') {      // preflight: the browser is asking permission
        http_response_code(204);
        exit;
    }

    // ---- 3. Which student? ------------------------------------------------
    $site = identify_site($origin, $config);

    // ---- 4. Read the body -------------------------------------------------
    $fields = read_fields($config);

    // ---- 5. Honeypot: a bot filled the hidden field -----------------------
    $honeypot = $config['honeypot_field'];
    $trap = $fields[$honeypot] ?? '';
    if (!is_string($trap) || trim($trap) !== '') {
        log_rejected($config, $origin, 'honeypot', $site);
        respond_success($config, $site);  // looks normal to the bot; nothing stored
    }

    // ---- 6. Unknown fields ------------------------------------------------
    $allowed = array_merge(KNOWN_FIELDS, [$honeypot]);
    foreach ($fields as $key => $value) {
        if (!in_array($key, $allowed, true)) {
            // Name the bad field only if it looks like an ordinary field name,
            // so a student can see e.g. "phone" or "submit". Anything odd stays generic.
            $label = preg_match('/^[A-Za-z0-9_-]{1,40}$/', (string) $key) ? " \"$key\"" : '';
            throw new Reject(400, 'unexpected_field',
                "The form sent an unexpected field$label. Only name, email, note and $honeypot are allowed " .
                '(a submit button must not have a name attribute).');
        }
        if (!is_string($value)) {
            throw new Reject(400, 'bad_value', 'Every field must be plain text.');
        }
    }

    // ---- 7. Validate each field ------------------------------------------
    $name  = trim($fields['name']  ?? '');
    $email = trim($fields['email'] ?? '');
    $note  = trim($fields['note']  ?? '');

    check_text('name',  $name,  (int) $config['max_name'],  true,  false);
    check_text('email', $email, (int) $config['max_email'], true,  false);
    check_text('note',  $note,  (int) $config['max_note'],  false, true);

    if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        throw new Reject(422, 'email_invalid', 'Please enter a valid email address.', 'email');
    }

    // ---- 8. Rate limit -----------------------------------------------------
    rate_limit($config, client_ip(), $site['home']);

    // ---- 9. Save, then email ----------------------------------------------
    $record = [
        'time'    => gmdate('c'),
        'student' => $site['student'],
        'site'    => $site['label'],
        'page'    => $site['home'],
        'ip'      => client_ip(),
        'name'    => $name,
        'email'   => $email,
        'note'    => $note,
    ];
    append_jsonl($config, 'accepted.jsonl', $record);   // the record of truth
    send_notification($config, $record);                // a mail failure is logged, not fatal

    respond_success($config, $site);

} catch (Reject $r) {
    if ($config !== null && $r->status !== 405) {
        log_rejected($config, $origin, $r->logReason, $site);
    }
    respond_error($r->status, $r->errorCode, $r->getMessage(), $r->field, $site['home'] ?? '');

} catch (Throwable $e) {
    // Anything unexpected: generic message out, details into the private log.
    log_error($config, get_class($e) . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
    respond_error(500, 'server_error', 'Something went wrong on the server. Please try again later.', null, $site['home'] ?? '');
}


/* =========================================================================
 * Helpers
 * ========================================================================= */

function load_config(): array
{
    if (!is_file(CONFIG_FILE)) {
        throw new RuntimeException('Config file not found at ' . CONFIG_FILE);
    }
    $config = require CONFIG_FILE;
    if (!is_array($config) || !isset($config['to_email']) || empty($config['storage_dir'])) {
        throw new RuntimeException('Config file is missing required settings');
    }
    if (!preg_match('/^[A-Za-z][A-Za-z0-9_-]*$/', (string) $config['honeypot_field'])) {
        throw new RuntimeException('honeypot_field must be a simple name');
    }
    return $config;
}

/** "HTTPS://Site.com/" -> "https://site.com". Returns '' for anything malformed. */
function normalize_origin(string $origin): string
{
    $origin = strtolower(rtrim(trim($origin), '/'));
    return preg_match('#^https?://[a-z0-9.-]+(:\d{1,5})?$#', $origin) ? $origin : '';
}

/** The shared student host, always as https://… */
function student_host(array $config): string
{
    return normalize_origin((string) $config['student_site']);
}

function is_localhost(string $origin, array $config): bool
{
    return !empty($config['allow_localhost'])
        && preg_match('#^http://(localhost|127\.0\.0\.1)(:\d{1,5})?$#', $origin) === 1;
}

/**
 * Is this origin allowed to post at all?
 * The plain-http version of the student host is let through here only so it
 * can get a clear "use https" message in identify_site().
 */
function origin_allowed(string $origin, array $config): bool
{
    $host = student_host($config);
    if ($origin === $host || $origin === preg_replace('#^https://#', 'http://', $host)) {
        return true;
    }
    foreach (array_keys($config['extra_origins'] ?? []) as $allowed) {
        if (normalize_origin((string) $allowed) === $origin) {
            return true;
        }
    }
    return is_localhost($origin, $config);
}

/**
 * Which student's site sent this?
 *
 * All students share one host (https://students.moravianinteractive.com), and
 * the Origin header never includes a path, so Origin alone can't tell them
 * apart. Instead we read the address of the page the form was on (the Referer
 * header): https://students.moravianinteractive.com/fall2026/jdoe/contact.html
 * → student "jdoe". Browsers send the full address because the page and this
 * processor are on the same host.
 *
 * This is for labelling and per-student rate limits, not security: a script
 * can fake Referer just as it can fake Origin.
 *
 * Returns ['student' => 'jdoe' or null, 'label' => text for the email, 'home' => the student's URL].
 */
function identify_site(string $origin, array $config): array
{
    if (is_localhost($origin, $config)) {
        return ['student' => null, 'label' => 'local test', 'home' => $origin];
    }
    foreach ($config['extra_origins'] ?? [] as $allowed => $label) {
        if (normalize_origin((string) $allowed) === $origin) {
            return ['student' => null, 'label' => (string) $label, 'home' => $origin];
        }
    }

    $host   = student_host($config);
    $folder = trim((string) $config['student_folder'], '/');
    $where  = "$host/$folder/YOUR-USERNAME/";

    if ($origin !== $host) {   // the http:// version of the student host
        throw new Reject(403, 'use_https', "Open your site with https:// (for example $where) and try again.");
    }

    $referer = (string) ($_SERVER['HTTP_REFERER'] ?? '');
    $refHost = normalize_origin(preg_replace('#^(https?://[^/?\#]+).*$#is', '$1', $referer));
    $path    = (string) parse_url($referer, PHP_URL_PATH);
    $pattern = '#^/' . preg_quote($folder, '#') . '/([A-Za-z0-9._-]{1,64})(/|$)#';

    if ($refHost !== $host || !preg_match($pattern, $path, $m)) {
        throw new Reject(403, 'student_unknown',
            "Couldn't tell which student's site this came from. The form must be on a page inside $where " .
            'and the page must not turn off the referrer (no referrerpolicy="no-referrer").');
    }

    $student = $m[1];

    // This copy of the script belongs to the student whose folder it sits in
    // (/fall2026/USERNAME/…/contact.php). Only that student's pages may use it,
    // so nobody can point their form at a classmate's copy.
    $owner = script_owner($folder);
    if ($owner !== null && $owner !== $student) {
        throw new Reject(403, 'wrong_student_folder',
            "This contact form belongs to $folder/$owner, but the page is in $folder/$student. " .
            'Use the copy of the form folder inside your own site folder.');
    }

    $roster  = $config['students'] ?? [];
    if ($roster !== [] && !array_key_exists($student, $roster)) {
        throw new Reject(403, 'student_not_listed',
            'This student folder is not on the contact form list. Ask your instructor to add your username.');
    }

    return [
        'student' => $student,
        'label'   => (string) ($roster[$student] ?? "$folder/$student"),
        'home'    => "$host/$folder/$student",
    ];
}

/**
 * Whose folder is this script in? "/fall2026/jdoe/form/contact.php" -> "jdoe".
 * null when the script isn't inside a student folder (e.g. a shared copy).
 * SCRIPT_NAME is set by the web server from the URL that was actually run.
 */
function script_owner(string $folder): ?string
{
    $script = (string) ($_SERVER['SCRIPT_NAME'] ?? '');
    $pattern = '#^/' . preg_quote($folder, '#') . '/([A-Za-z0-9._-]{1,64})/#';
    return preg_match($pattern, $script, $m) ? $m[1] : null;
}

/** Only ever called with an origin that passed origin_allowed(), so we reflect only allowlisted sites. */
function send_cors_headers(string $origin): void
{
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept');
    header('Access-Control-Max-Age: 600');
    header('Vary: Origin');
}

/**
 * Returns the submitted fields as an array.
 * Accepts: application/x-www-form-urlencoded  (plain HTML form)
 *          multipart/form-data                (fetch() with new FormData(form))
 *          application/json                   (fetch() with JSON.stringify)
 */
function read_fields(array $config): array
{
    $max = (int) $config['max_body_bytes'];
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $max) {
        throw new Reject(413, 'too_large', 'The submission is too large.');
    }

    $type = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));

    if ($type === 'application/json') {
        $raw = (string) file_get_contents('php://input', false, null, 0, $max + 1);
        if (strlen($raw) > $max) {
            throw new Reject(413, 'too_large', 'The submission is too large.');
        }
        $data = json_decode($raw, true, 4);
        // Must be a JSON object like {"name": "...", ...}, not a list or a string.
        if (!is_array($data) || ($data !== [] && array_keys($data) === range(0, count($data) - 1))) {
            throw new Reject(400, 'bad_json', 'The request body must be a JSON object such as {"name": "...", "email": "..."}.');
        }
        return $data;
    }

    if ($type === 'application/x-www-form-urlencoded' || $type === 'multipart/form-data') {
        if (!empty($_FILES)) {
            throw new Reject(400, 'unexpected_field', 'File uploads are not accepted.');
        }
        return $_POST;
    }

    throw new Reject(415, 'unsupported_type',
        'Send the form as a normal form post, as FormData, or as JSON (Content-Type: application/json).');
}

/**
 * Required / length / character checks for one field.
 * $multiline = false: no newlines or control characters at all (name, email —
 * these could end up near email headers, so newlines are never allowed).
 */
function check_text(string $field, string $value, int $max, bool $required, bool $multiline): void
{
    $label = ucfirst($field);

    if ($required && $value === '') {
        throw new Reject(422, "{$field}_required", "Please enter your $field.", $field);
    }
    if (preg_match('//u', $value) !== 1) {
        throw new Reject(422, "{$field}_invalid", "$label contains characters that can't be read.", $field);
    }
    if (preg_match_all('/./su', $value) > $max) {
        throw new Reject(422, "{$field}_too_long", "$label is too long (maximum $max characters).", $field);
    }
    // Control characters: \x00-\x1F and \x7F. A note may keep tabs and line breaks.
    $pattern = $multiline ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/';
    if (preg_match($pattern, $value)) {
        $msg = $multiline ? "$label contains invalid characters." : "$label must be a single line with no special characters.";
        throw new Reject(422, "{$field}_invalid", $msg, $field);
    }
}

/**
 * The visitor's IP. We deliberately ignore X-Forwarded-For: anyone can set it,
 * which would let a spammer dodge the rate limit.
 */
function client_ip(): string
{
    return (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
}

/**
 * File-based rate limit, one small JSON file per (IP, student site) pair holding the
 * timestamps of recent accepted submissions. The file name is a hash, so no
 * part of the request ever becomes part of a path.
 */
function rate_limit(array $config, string $ip, string $siteHome): void
{
    $dir = storage_path($config, 'ratelimit');
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
    }
    $file = $dir . '/' . hash('sha256', $ip . '|' . $siteHome) . '.json';

    $fh = fopen($file, 'c+');
    flock($fh, LOCK_EX);
    try {
        $now   = time();
        $times = json_decode((string) stream_get_contents($fh), true);
        $times = is_array($times) ? $times : [];
        $times = array_values(array_filter($times, fn($t) => is_int($t) && $t > $now - 86400));

        $recent = count(array_filter($times, fn($t) => $t > $now - (int) $config['rate_limit_short_window']));

        if ($recent >= (int) $config['rate_limit_short'] || count($times) >= (int) $config['rate_limit_daily']) {
            header('Retry-After: ' . (int) $config['rate_limit_short_window']);
            throw new Reject(429, 'rate_limited', 'Too many messages from you in a short time. Please wait a few minutes and try again.');
        }

        $times[] = $now;
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, json_encode($times));
    } finally {
        flock($fh, LOCK_UN);
        fclose($fh);
    }
}

function storage_path(array $config, string $name): string
{
    return rtrim((string) $config['storage_dir'], '/') . '/' . $name;
}

/** Append one JSON object as one line. Locks the file so two posts can't interleave. */
function append_jsonl(array $config, string $file, array $record): void
{
    $dir = rtrim((string) $config['storage_dir'], '/');
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
    }
    $line = json_encode($record, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) . "\n";
    if (file_put_contents("$dir/$file", $line, FILE_APPEND | LOCK_EX) === false) {
        throw new RuntimeException("Could not write $file");
    }
}

/**
 * Rejections go in their own log: time, origin, student, IP and a reason code —
 * never the submitted text.
 */
function log_rejected(array $config, string $origin, string $reason, ?array $site = null): void
{
    try {
        append_jsonl($config, 'rejected.jsonl', [
            'time'    => gmdate('c'),
            'origin'  => $origin,
            'student' => $site['student'] ?? null,
            'ip'      => client_ip(),
            'reason'  => $reason,
        ]);
    } catch (Throwable $e) {
        // Logging must never turn a clean rejection into a crash.
    }
}

function log_error(?array $config, string $detail): void
{
    try {
        if ($config !== null) {
            append_jsonl($config, 'errors.jsonl', ['time' => gmdate('c'), 'error' => $detail]);
            return;
        }
    } catch (Throwable $e) {
        // fall through to the server's own error log
    }
    error_log('[art346-contact] ' . $detail);
}

/**
 * Email the message to the site owner (to_email in config.php).
 *  - The recipient and From come from config only.
 *  - The visitor's name (subject) and email (Reply-To) are the only user values
 *    in headers. Both have already passed the no-newlines check, and the email
 *    passed FILTER_VALIDATE_EMAIL.
 *  - The message is sent as HTML with a plain-text version for old mail apps.
 *    Every user value in the HTML is escaped.
 */
function send_notification(array $config, array $r): void
{
    $method = $config['mail_method'] ?? 'mail';
    if ($method === 'none') {
        return;
    }

    $subject = trim($config['subject_prefix'] . ' New message from ' . $r['name']);
    $when    = friendly_time($config, $r['time']);
    $html    = email_html($config, $r, $when);

    // A single text/html part, base64-encoded. Don't make this
    // multipart/alternative: the host's outgoing mail filter keeps only the
    // first part of a multipart email, so the HTML never arrived. Tested on the
    // server: single-part base64 HTML is the format that gets through intact.
    // The body uses "\n" line endings; the server's sendmail converts them.
    $body = chunk_split(base64_encode($html), 76, "\n");

    $domain  = substr(strrchr((string) $config['from_email'], '@'), 1);
    $headers = [
        'From'                      => encode_header((string) $config['from_name']) . ' <' . $config['from_email'] . '>',
        'Reply-To'                  => $r['email'],
        'Date'                      => date('r'),
        'Message-ID'                => '<' . bin2hex(random_bytes(12)) . '@' . $domain . '>',
        'MIME-Version'              => '1.0',
        'Content-Type'              => 'text/html; charset=UTF-8',
        'Content-Transfer-Encoding' => 'base64',
    ];

    if ($method === 'log') {   // testing: write the email to files instead of sending
        $raw = "To: {$config['to_email']}\nSubject: $subject\n";
        foreach ($headers as $k => $v) {
            $raw .= "$k: $v\n";
        }
        file_put_contents(storage_path($config, 'outbox.log'), $raw . "\n" . $body . "-----\n", FILE_APPEND | LOCK_EX);
        file_put_contents(storage_path($config, 'outbox-last.html'), $html, LOCK_EX);   // open in a browser to preview
        return;
    }

    // -f sets the envelope sender; many shared hosts reject mail without it.
    $sent = mail((string) $config['to_email'], encode_header($subject), $body, $headers, '-f' . $config['from_email']);
    if (!$sent) {
        log_error($config, 'mail() returned false for submission at ' . $r['time']);
    }
}

/** "2026-11-23T21:05:22+00:00" -> "Monday, November 23, 2026 at 4:05 PM EST" in the configured time zone. */
function friendly_time(array $config, string $iso): string
{
    try {
        $zone = new DateTimeZone((string) ($config['timezone'] ?? 'America/New_York'));
    } catch (Throwable $e) {
        $zone = new DateTimeZone('UTC');
    }
    return (new DateTimeImmutable($iso))->setTimezone($zone)->format('l, F j, Y \a\t g:i A T');
}

/** A #rrggbb color from config, or the default. Never anything else, since it goes into HTML. */
function accent_color(array $config): string
{
    $color = trim((string) ($config['email_accent_color'] ?? ''));
    if (preg_match('/^#[0-9a-f]{3}$/i', $color)) {
        $color = '#' . $color[1] . $color[1] . $color[2] . $color[2] . $color[3] . $color[3];
    }
    return preg_match('/^#[0-9a-f]{6}$/i', $color) ? strtolower($color) : '#4f46e5';
}

/** Black or white text, whichever reads better on the accent color. */
function text_on(string $hex): string
{
    [$r, $g, $b] = array_map(fn($c) => hexdec($c) / 255, str_split(substr($hex, 1), 2));
    $lin = fn($c) => $c <= 0.03928 ? $c / 12.92 : (($c + 0.055) / 1.055) ** 2.4;
    $lum = 0.2126 * $lin($r) + 0.7152 * $lin($g) + 0.0722 * $lin($b);
    return $lum > 0.4 ? '#111827' : '#ffffff';
}

function email_html(array $config, array $r, string $when): string
{
    $e      = fn(string $s) => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $accent = accent_color($config);
    $onAcc  = text_on($accent);
    $first  = preg_split('/\s+/u', $r['name'])[0] ?? $r['name'];
    $mailto = 'mailto:' . str_replace('%40', '@', rawurlencode($r['email']));
    $note   = $r['note'] !== ''
        ? nl2br($e($r['note']), false)
        : '<span style="color:#9ca3af;font-style:italic">No message, just their contact details.</span>';
    $preview = $r['note'] !== '' ? (preg_match('/^.{0,110}/su', preg_replace('/\s+/u', ' ', $r['note']), $m) ? $m[0] : '') : 'Contact details from your website';
    $page   = $r['page'] . '/';
    $font   = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

    return '<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>New message from ' . $e($r['name']) . '</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:' . $font . ';color:#111827">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">' . $e($preview) . '</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden">
    <tr><td style="height:6px;background:' . $accent . ';font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td style="padding:32px 36px 8px">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' . $accent . '">New message</p>
      <h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:700;color:#111827">' . $e($r['name']) . ' sent you a message</h1>
      <p style="margin:8px 0 0;font-size:14px;color:#6b7280">' . $e($when) . '</p>
    </td></tr>
    <tr><td style="padding:24px 36px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px">
        <tr>
          <td style="padding:10px 0;border-top:1px solid #f0f0f2;width:84px;color:#6b7280;font-size:13px">Name</td>
          <td style="padding:10px 0;border-top:1px solid #f0f0f2;font-weight:600">' . $e($r['name']) . '</td>
        </tr>
        <tr>
          <td style="padding:10px 0;border-top:1px solid #f0f0f2;border-bottom:1px solid #f0f0f2;color:#6b7280;font-size:13px">Email</td>
          <td style="padding:10px 0;border-top:1px solid #f0f0f2;border-bottom:1px solid #f0f0f2"><a href="' . $e($mailto) . '" style="color:' . $accent . ';text-decoration:none;font-weight:600">' . $e($r['email']) . '</a></td>
        </tr>
      </table>
    </td></tr>
    <tr><td style="padding:24px 36px 0">
      <p style="margin:0 0 10px;font-size:13px;color:#6b7280">Message</p>
      <div style="background:#f9fafb;border-left:4px solid ' . $accent . ';border-radius:8px;padding:18px 20px;font-size:16px;line-height:1.6;color:#1f2937;word-wrap:break-word">' . $note . '</div>
    </td></tr>
    <tr><td style="padding:28px 36px 32px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:' . $accent . '">
        <a href="' . $e($mailto) . '" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:' . $onAcc . ';text-decoration:none;border-radius:8px">Reply to ' . $e($first) . '</a>
      </td></tr></table>
      <p style="margin:14px 0 0;font-size:13px;color:#6b7280">Or just hit Reply. It goes straight to ' . $e($r['email']) . '.</p>
    </td></tr>
    <tr><td style="padding:18px 36px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.5;color:#9ca3af">
      Sent from the contact form on <a href="' . $e($page) . '" style="color:#6b7280">' . $e(preg_replace('#^https?://#', '', $page)) . '</a>
    </td></tr>
  </table>
</td></tr></table>
</body></html>
';
}

/** Subjects may contain non-ASCII (e.g. an em dash); encode them per RFC 2047. */
function encode_header(string $text): string
{
    return preg_match('/[^\x20-\x7E]/', $text) ? '=?UTF-8?B?' . base64_encode($text) . '?=' : $text;
}

/**
 * Was this a plain HTML form (the browser is navigating to this page) rather
 * than fetch()? Modern browsers say so in Sec-Fetch-Mode; older ones only
 * tell us they want HTML back.
 */
function is_page_navigation(): bool
{
    $mode = $_SERVER['HTTP_SEC_FETCH_MODE'] ?? '';
    if ($mode !== '') {
        return $mode === 'navigate';
    }
    return str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'text/html');
}

/** $site comes from identify_site(), so 'home' is always our own trusted URL. */
function respond_success(array $config, array $site): void
{
    if (is_page_navigation()) {
        $redirect = (string) ($config['redirect'] ?? '');
        if ($redirect !== '') {
            header('Location: ' . str_replace('{site}', $site['home'], $redirect), true, 303);
            exit;
        }
        send_html(200, 'Thank you', 'Your message has been sent.', $site['home']);
    }
    send_json(200, ['ok' => true]);
}

function respond_error(int $status, string $code, string $message, ?string $field, string $backTo): void
{
    if (is_page_navigation()) {
        send_html($status, 'Your message was not sent', $message, $backTo);
    }
    send_json($status, ['ok' => false, 'error' => $message, 'code' => $code, 'field' => $field]);
}

function send_json(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Tiny page for plain HTML forms. Everything printed is escaped. */
function send_html(int $status, string $title, string $message, string $backTo): void
{
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    $e    = fn(string $s) => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $back = $backTo !== '' ? '<p><a href="' . $e($backTo) . '/">Back to the site</a></p>' : '';
    echo '<!doctype html><html lang="en"><meta charset="utf-8">'
       . '<meta name="viewport" content="width=device-width, initial-scale=1">'
       . '<title>' . $e($title) . '</title>'
       . '<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem">'
       . '<h1>' . $e($title) . '</h1><p>' . $e($message) . '</p>' . $back . '</body></html>';
    exit;
}
