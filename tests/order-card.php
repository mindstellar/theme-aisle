<?php
/*
 * This file is part of Aisle, a Shopclass (Mindstellar) theme.
 * Copyright (c) 2026 Navjot Tomer (Mindstellar) and contributors
 *
 * Distributed under the GNU General Public License v3.0 or later. See LICENSE.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/**
 * cart/order-card.php: a free order taken back reads Cancelled, a paid one Refunded.
 * Usage:  php tests/order-card.php
 */

declare(strict_types=1);

define('ABS_PATH', '/');
function osc_esc_html($text = ''): string
{
    return htmlspecialchars((string) $text, ENT_QUOTES);
}
function __(string $text, string $domain = ''): string
{
    return $text;
}
function _e(string $text, string $domain = ''): void
{
    echo $text;
}
function _n(string $one, string $many, int $n, string $domain = ''): string
{
    return $n === 1 ? $one : $many;
}
function aisle_icon(string $name, bool $small = false): string
{
    return '';
}
function osc_contact_url(): string
{
    return '/contact';
}
function osc_format_date(string $date, string $format = ''): string
{
    return $date;
}
function osc_address_text(array $address): string
{
    return '';
}

require dirname(__DIR__) . '/cart/order-card.php';

$card = static fn (string $gateway): string => aisle_order_card(
    ['id' => 7, 'number' => '#7', 'kind' => 'goods', 'status' => 'refunded', 'gateway' => ['id' => $gateway, 'name' => $gateway], 'lines' => []],
    ['variants' => [], 'downloads' => []]
);
$checks = [
    'a free order reads Cancelled' => str_contains($card('none'), 'Cancelled') && !str_contains($card('none'), 'Refunded'),
    'a paid order reads Refunded'  => str_contains($card('stripe'), 'Refunded') && !str_contains($card('stripe'), 'Cancelled'),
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
