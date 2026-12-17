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
 * common/head-seo.php prints title, description, canonical, robots and hreflang from the seo route. Share tags and
 * JSON-LD come from core, and no extra listings call is made on a category page.
 * Usage:  php tests/head-seo.php
 */

declare(strict_types=1);

define('ABS_PATH', '/');
define('AISLE_DIR', dirname(__DIR__));

$GLOBALS['calls'] = [];
$GLOBALS['for']   = 'home';

function osc_is_ad_page(): bool
{
    return $GLOBALS['for'] === 'listing';
}
function osc_item_id(): int
{
    return 7;
}
function osc_is_static_page(): bool
{
    return false;
}
function osc_is_search_page(): bool
{
    return $GLOBALS['for'] === 'category';
}
function osc_search_pattern(): string
{
    return '';
}
function osc_is_home_page(): bool
{
    return $GLOBALS['for'] === 'home';
}
function osc_is_404(): bool
{
    return false;
}
function osc_page_title(): string
{
    return 'Shop';
}
function osc_base_url(): string
{
    return 'http://shop.test/';
}
function osc_search_url(array $p = []): string
{
    return 'http://shop.test/search';
}
function osc_esc_html($t = ''): string
{
    return htmlspecialchars((string) $t, ENT_QUOTES);
}
function meta_title(): string
{
    return 'Shop';
}
function __(string $t, string $d = ''): string
{
    return $t;
}
function aisle_catalogue_state(): array
{
    return ['slug' => 'shoes', 'q' => ''];
}
function osc_default_results_per_page_at_search(): int
{
    return 24;
}
function aisle_api(string $path, array $query = []): ?array
{
    $GLOBALS['calls'][] = $path;
    if ($path === 'seo') {
        return ['data' => [
            'title' => 'T', 'description' => 'D', 'canonical' => 'http://shop.test/c', 'robots' => 'index, follow',
            'hreflang' => [['locale' => 'en_US', 'url' => 'http://shop.test/c']],
            'og' => ['type' => 'product', 'title' => 'T', 'image' => 'http://shop.test/i.jpg'],
            'breadcrumbs' => [['name' => 'Home', 'url' => 'http://shop.test/']],
        ]];
    }

    return ['data' => [['title' => 'A', 'url' => 'http://shop.test/a']]];
}

function page(string $for): string
{
    $GLOBALS['for']   = $for;
    $GLOBALS['calls'] = [];
    ob_start();
    (static function (): void {
        require AISLE_DIR . '/common/head-seo.php';
    })();

    return (string) ob_get_clean();
}

$checks = [];
foreach (['home', 'listing', 'category'] as $for) {
    $html = page($for);
    $checks[$for . ': canonical and hreflang stay']  = str_contains($html, 'rel="canonical"') && str_contains($html, 'hreflang="en-US"');
    $checks[$for . ': no share tags']                = !str_contains($html, 'og:') && !str_contains($html, 'twitter:');
    $checks[$for . ': no JSON-LD']                   = !str_contains($html, 'ld+json');
    $checks[$for . ': only the seo call is made']    = $GLOBALS['calls'] === ['seo'];
}
$failed = 0;
foreach ($checks as $what => $ok) {
    if (!$ok) {
        $failed++;
        echo 'FAIL  ' . $what . "\n";
    }
}
echo $failed === 0 ? 'PASS  ' . count($checks) . " cases\n" : "$failed failed\n";
exit($failed === 0 ? 0 : 1);
