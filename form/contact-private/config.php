<?php
/*
 * ART 346 contact form — settings
 * ===============================
 *
 *   STUDENTS: change ONE thing — the email address on the line marked
 *   >>> below. Keep the quotes. (You may also change the optional email
 *   color right under it.) Don't change anything else in this file.
 *
 * This file is private: the .htaccess file in this folder stops anyone
 * from opening it (or the saved messages in storage/) in a browser.
 */

return [

    // >>> Your email address. Every message from your contact form goes here.
    'to_email'   => 'kubisekl@moravian.edu',

    // Optional: the accent color of the email you receive (top bar, links,
    // Reply button). Any hex color like '#e11d48' or '#0f766e'.
    'email_accent_color' => '#d5a3a6',

    // ==================================================================
    // Everything below is set up by your instructor. Leave it alone.
    // ==================================================================

    // A fixed "From" address. Use a real mailbox on YOUR hosting domain,
    // otherwise many inboxes will treat the message as spam.
    'from_email' => 'forms@moravianinteractive.com',
    'from_name'  => 'ART 346 Contact Form',

    // Time zone for the date shown in the email.
    'timezone' => 'America/New_York',

    // Prefix for every subject line: "[ART 346] New message from Ada Lovelace".
    'subject_prefix' => '[ART 346]',

    // How to send mail:
    //   'mail' — PHP mail() through the host's mail server (normal setting)
    //   'log'  — don't send; write the email to storage/outbox.log (for testing)
    //   'none' — don't send anything; the JSONL file is the only record
    'mail_method' => 'mail',

    // ---- Which websites may post to this form ------------------------
    // Every student's site lives on this one host, in its own folder:
    //     https://students.moravianinteractive.com/fall2026/USERNAME/
    // The processor works out the USERNAME from the address of the page
    // the form is on, and puts it in the email subject.
    'student_site'   => 'https://students.moravianinteractive.com',
    'student_folder' => 'fall2026',      // change each semester

    // Optional class list. Leave empty to accept ANY folder under
    // student_folder. Fill it in to accept only these usernames; the text
    // on the right replaces "fall2026/username" in the email subject.
    // The form only accepts messages from pages in the same student folder
    // as this copy of contact.php.
    'students' => [
        // 'jdoe'   => 'Jane Doe — Bean There Coffee',
        // 'asmith' => 'Alex Smith — Cork & Crate Wines',
    ],

    // Any other site that may post, e.g. a student using their own domain:
    //     'https://janes-coffee.com' => 'Jane Doe — own domain',
    // Exact origin: https:// + hostname, no path, no trailing slash.
    'extra_origins' => [],

    // Accept posts from a local dev server (http://localhost:PORT). Only
    // useful if that server runs PHP; VS Code Live Server does not.
    'allow_localhost' => false,

    // ---- Spam trap ----------------------------------------------------
    // Name of the hidden field that must stay empty. If you change it,
    // every student form must change too.
    'honeypot_field' => 'website',

    // ---- Size limits (characters) -------------------------------------
    'max_name'  => 100,
    'max_email' => 254,
    'max_note'  => 5000,
    'max_body_bytes' => 16384,   // whole request, before parsing

    // ---- Rate limits --------------------------------------------------
    // Counted per visitor IP. Each student's copy keeps its own count.
    // Only accepted submissions count; typos that fail validation don't.
    'rate_limit_short'        => 5,     // submissions allowed ...
    'rate_limit_short_window' => 600,   // ... per this many seconds (10 min)
    'rate_limit_daily'        => 20,    // submissions allowed per 24 hours

    // ---- Storage ------------------------------------------------------
    // Folder for submissions and logs. Must be writable by PHP. It sits
    // inside contact-private/, so the .htaccess there keeps it private.
    'storage_dir' => __DIR__ . '/storage',

    // ---- Plain-HTML form fallback (no JavaScript) ---------------------
    // After a successful plain form post, send the visitor here.
    // {site} is replaced with the student's own folder, so
    // '{site}/thanks.html' sends them to
    // https://students.moravianinteractive.com/fall2026/USERNAME/thanks.html
    // Leave empty to show a simple built-in "Thanks" page instead.
    'redirect' => '',
];
