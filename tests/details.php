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
 * common/product/details.php: a date interval custom field prints its two dates with no warning,
 * an empty one is left out, and lists still join with commas.
 * Usage:  php tests/details.php
 */

declare(strict_types=1);

define('ABS_PATH', '/');
define('AISLE_DIR', dirname(__DIR__));
function osc_esc_html($text = ''): string
{
    return htmlspecialchars((string) $text, ENT_QUOTES);
}
function _e(string $text, string $domain = ''): void
{
    echo $text;
}
function aisle_icon(string $name, bool $small = false): string
{
    return '';
}

set_error_handler(static function (int $no, string $msg): bool {
    throw new ErrorException($msg, 0, $no);
});
function osc_format_date($date, $format = null): string
{
    return gmdate('j M Y', (int) strtotime((string) $date));
}

function aisle_details(array $fields): string
{
    $GLOBALS['aisle_listing'] = ['description' => '', 'custom_fields' => $fields];
    ob_start();
    try {
        (static function (): void {
            require AISLE_DIR . '/common/product/details.php';
        })();
    } catch (Throwable $e) {
        ob_end_clean();

        return 'ERROR ' . $e->getMessage();
    }

    return (string) ob_get_clean();
}

$html = aisle_details([
    ['name' => 'Runs', 'type' => 'dateinterval', 'value' => ['from' => '2026-10-01T00:00:00Z', 'to' => '2026-12-15T00:00:00Z']],
    ['name' => 'Starts', 'type' => 'dateinterval', 'value' => ['from' => '2026-11-02T00:00:00Z', 'to' => null]],
    ['name' => 'Open', 'type' => 'date', 'value' => '2026-09-30T00:00:00Z'],
    ['name' => 'Tools', 'type' => 'checkbox', 'value' => ['Excel', 'Sheets']],
    ['name' => 'Level', 'type' => 'text', 'value' => 'Beginner'],
]);
$none = aisle_details([['name' => 'Runs', 'type' => 'dateinterval', 'value' => null]]);

$checks = [
    'no warning is raised'            => !str_starts_with($html, 'ERROR'),
    'an interval prints both dates'   => str_contains($html, '<dd>1 Oct 2026 – 15 Dec 2026</dd>'),
    'an open-ended interval prints one' => str_contains($html, '<dd>2 Nov 2026</dd>'),
    'a date prints as a date'         => str_contains($html, '<dd>30 Sep 2026</dd>'),
    'a list joins with commas'        => str_contains($html, '<dd>Excel, Sheets</dd>'),
    'text prints as it is'            => str_contains($html, '<dd>Beginner</dd>'),
    'an empty interval prints nothing' => trim($none) === '',
];
$failed = 0;
foreach ($checks as $what => $ok) {
    if (!$ok) {
        $failed++;
        echo 'FAIL  ' . $what . "\n";
    }
}
echo $failed === 0 ? 'PASS  ' . count($checks) . " cases\n" : "$failed failed\n";
exit($failed === 0 ? 0 : 1);
