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
 * The account menu: Wishlist is added with its icon and route, the order page lights "Your orders",
 * and the theme's own account pages print core's menu with one current entry.
 * Usage:  php tests/account-menu.php
 */

declare(strict_types=1);

define('AISLE_DIR', dirname(__DIR__));
function __(string $text, string $domain = ''): string
{
    return $text;
}
function aisle_wishlist_url(): string
{
    return '/wishlist';
}
function osc_account_nav(): string
{
    return '<nav class="oe-account-nav"><ul><li class="opt_wishlist"><a href="/wishlist" aria-current="page">Wishlist</a></li></ul></nav>';
}

require AISLE_DIR . '/inc/account-menu.php';
require AISLE_DIR . '/cart/order-card.php';

$menu   = aisle_account_menu([
    ['name' => 'Your orders', 'url' => '/o', 'class' => 'opt_billing_orders'],
    'junk',
]);
$byCls  = [];
foreach ($menu as $entry) {
    if (is_array($entry)) {
        $byCls[$entry['class']] = $entry;
    }
}
$dom = new DOMDocument();
@$dom->loadHTML(aisle_account_nav('wishlist'));
$xp = new DOMXPath($dom);

$checks = [
    'the wishlist entry carries icon, order and route' => ($byCls['opt_wishlist']['icon'] ?? '') === 'heart'
        && ($byCls['opt_wishlist']['order'] ?? 0) === 35
        && ($byCls['opt_wishlist']['match'] ?? []) === ['route:aisle-wishlist'],
    'the order page lights Your orders' => ($byCls['opt_billing_orders']['match'] ?? []) === ['route:aisle-order'],
    'a bad filter input still yields a list' => count(aisle_account_menu('x')) === 1,
    'the theme page prints core\'s menu, one current entry' => $xp->query('//nav[contains(@class,"oe-account-nav")]')->length === 1
        && $xp->query('//a[@aria-current="page"]')->length === 1,
    'no theme-drawn tab list is left' => $xp->query('//*[contains(@class,"acct-nav")]')->length === 0,
];

$fail = 0;
foreach ($checks as $name => $ok) {
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . "\n";
    $fail += $ok ? 0 : 1;
}
exit($fail ? 1 : 0);
