<?php
/*
 * This file is part of Aisle, a Shopclass (Mindstellar) theme.
 * Copyright (c) 2026 Navjot Tomer (Mindstellar) and contributors
 *
 * Distributed under the GNU General Public License v3.0 or later. See LICENSE.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

declare(strict_types=1);

if (!function_exists('aisle_seo_context')) {
    /**
     * Which seo route the current page maps to: [for, id, q]. 'for' is '' for pages without one.
     *
     * @return array{0:string,1:string,2:string}
     */
    function aisle_seo_context(): array
    {
        if (osc_is_ad_page()) {
            return ['listing', (string) (int) osc_item_id(), ''];
        }
        if (osc_is_static_page()) {
            return ['page', (string) (int) osc_static_page_id(), ''];
        }
        if (osc_is_search_page()) {
            require_once AISLE_DIR . '/common/catalogue.php';
            $state = aisle_catalogue_state();
            if ($state['slug'] !== '' && $state['q'] === '') {
                return ['category', $state['slug'], ''];
            }

            return ['search', '', $state['q']];
        }
        if (osc_is_home_page()) {
            return ['home', '', ''];
        }

        return ['', '', ''];
    }

    /**
     * Print a <meta> or <link> tag; skipped when the value is empty.
     *
     * @param array<string,string> $attrs
     */
    function aisle_head_tag(string $tag, array $attrs): void
    {
        foreach ($attrs as $value) {
            if ($value === '') {
                return;
            }
        }
        $html = '';
        foreach ($attrs as $name => $value) {
            $html .= ' ' . $name . '="' . osc_esc_html($value) . '"';
        }
        echo '<' . $tag . $html . '>' . PHP_EOL;
    }

    /**
     * Plain text of an HTML description, cut at 300 characters.
     */
    function aisle_plain(string $html): string
    {
        $text = trim((string) preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8')));

        return mb_strlen($text, 'UTF-8') > 300 ? mb_substr($text, 0, 299, 'UTF-8') . '…' : $text;
    }
}

[$aisle_for, $aisle_seo_id, $aisle_seo_q] = aisle_seo_context();
$aisle_site = (string) osc_page_title();
$aisle_seo  = null;
if ($aisle_for !== '') {
    $aisle_seo = aisle_api('seo', array_filter(['for' => $aisle_for, 'id' => $aisle_seo_id, 'q' => $aisle_seo_q], static fn ($v): bool => $v !== ''));
    $aisle_seo = is_array($aisle_seo['data'] ?? null) ? $aisle_seo['data'] : null;
}
$aisle_missing = http_response_code() === 404 || osc_is_404();

if ($aisle_seo === null) {
    // Pages the seo route does not cover (account, login, contact, errors): core's title, never indexed.
    $aisle_title = (string) meta_title();
    if ($aisle_missing) {
        $aisle_title = sprintf(__('Page not found - %s', 'aisle'), $aisle_site);
    }
    echo '<title>' . osc_esc_html($aisle_title !== '' ? $aisle_title : $aisle_site) . '</title>' . PHP_EOL;
    echo '<meta name="robots" content="noindex, follow">' . PHP_EOL;

    return;
}

echo '<title>' . osc_esc_html($aisle_missing ? sprintf(__('Page not found - %s', 'aisle'), $aisle_site) : (string) ($aisle_seo['title'] ?? $aisle_site)) . '</title>' . PHP_EOL;
aisle_head_tag('meta', ['name' => 'description', 'content' => aisle_plain((string) ($aisle_seo['description'] ?? ''))]);
aisle_head_tag('link', ['rel' => 'canonical', 'href' => (string) ($aisle_seo['canonical'] ?? '')]);
aisle_head_tag('meta', ['name' => 'robots', 'content' => $aisle_missing ? 'noindex, follow' : (string) ($aisle_seo['robots'] ?? '')]);
foreach ((array) ($aisle_seo['hreflang'] ?? []) as $aisle_alt) {
    if (is_array($aisle_alt)) {
        aisle_head_tag('link', ['rel' => 'alternate', 'hreflang' => str_replace('_', '-', (string) ($aisle_alt['locale'] ?? '')), 'href' => (string) ($aisle_alt['url'] ?? '')]);
    }
}
