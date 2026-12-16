<?php
/*
 * This file is part of Aisle (Mindstellar).
 * Copyright (c) 2026 Navjot Tomer (Mindstellar) and contributors
 *
 * Distributed under the GNU General Public License v3.0 or later. See LICENSE.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/**
 * common/product/report.php: a visitor gets a report form for the listing; the seller does not.
 * Usage:  php tests/report.php
 */

declare(strict_types=1);

define('ABS_PATH', '/');
define('AISLE_DIR', dirname(__DIR__));
require_once AISLE_DIR . '/inc/url.php';
function osc_esc_html($text = ''): string
{
    return htmlspecialchars((string) $text, ENT_QUOTES);
}
function _e(string $text, string $domain = ''): void
{
    echo $text;
}
function __(string $text, string $domain = ''): string
{
    return $text;
}
function osc_language_field(): string
{
    return '<input type="hidden" name="lang" value="es">';
}
function osc_base_url($with_index = false): string
{
    return 'https://example.test/index.php';
}
function osc_item_id(): int
{
    return 42;
}
function osc_item_user_id(): int
{
    return 7;
}
function osc_is_web_user_logged_in(): bool
{
    return $GLOBALS['viewer'] !== null;
}
function osc_logged_user_id(): int
{
    return (int) $GLOBALS['viewer'];
}
function osc_recaptcha_reports_enabled(): bool
{
    return false;
}
function osc_captcha_enabled(): bool
{
    return false;
}

function aisle_report(?int $viewer): string
{
    $GLOBALS['viewer'] = $viewer;
    ob_start();
    (static function (): void {
        require AISLE_DIR . '/common/product/report.php';
    })();

    return (string) ob_get_clean();
}

$visitor = aisle_report(null);
$other   = aisle_report(9);
$seller  = aisle_report(7);

$checks = [
    'the report keeps its language'    => substr_count($visitor, 'name="lang" value="es"') === 1,
    'a visitor gets the form'          => str_contains($visitor, 'name="action" value="mark"'),
    'it names the item page'           => str_contains($visitor, 'name="page" value="item"'),
    'it carries the listing id'        => str_contains($visitor, 'name="id" value="42"'),
    'it offers the spam reason'        => str_contains($visitor, 'value="spam"'),
    'another member gets the form'     => str_contains($other, 'name="action" value="mark"'),
    'the seller gets nothing'          => trim($seller) === '',
];
$failed = 0;
foreach ($checks as $what => $ok) {
    if (!$ok) {
        $failed++;
        fwrite(STDERR, "FAIL: $what\n");
    }
}
echo $failed === 0 ? 'PASS  ' . count($checks) . " cases\n" : "$failed failed\n";
exit($failed === 0 ? 0 : 1);
