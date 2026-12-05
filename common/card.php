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

if (!function_exists('aisle_card')) {
    /**
     * What a listing sells for: the cheapest variant that has its own price, with `from` set
     * when the variants differ. Without variant prices it is the listing's own price.
     *
     * @param array<string,mixed> $listing an API listing with `product` fields
     *
     * @return array{currency:?string,now:float,from:bool,priced:array<int,array<string,mixed>>,lead:?array<string,mixed>}
     */
    function aisle_listing_price(array $listing): array
    {
        $price    = is_array($listing['price'] ?? null) ? $listing['price'] : null;
        $variants = $listing['product']['variants'] ?? [];
        $priced   = array_filter(is_array($variants) ? $variants : [], static fn ($row): bool => is_array($row) && is_numeric($row['price'] ?? null) && (float) $row['price'] > 0);
        $out      = [
            'currency' => is_array($price) ? ($price['currency'] ?? null) : null,
            'now'      => $price !== null ? (float) ($price['amount'] ?? 0) : 0.0,
            'from'     => false,
            'priced'   => $priced,
            'lead'     => null,
        ];
        if ($priced !== []) {
            usort($priced, static fn (array $a, array $b): int => (float) $a['price'] <=> (float) $b['price']);
            $out['priced'] = $priced;
            $out['lead']   = $priced[0];
            $out['now']    = (float) $priced[0]['price'];
            $out['from']   = count($priced) > 1 && (float) end($priced)['price'] > $out['now'];
        }

        return $out;
    }

    /**
     * The price line of a listing as text, "From €15" when its variants differ; empty when it has no price.
     *
     * @param array<string,mixed> $listing
     */
    function aisle_listing_price_text(array $listing): string
    {
        $shown = aisle_listing_price($listing);
        if ($shown['priced'] === []) {
            return (string) ($listing['price']['formatted'] ?? '');
        }
        $money = aisle_money((string) $shown['now'], $shown['currency']);

        return $shown['from'] ? sprintf(__('From %s', 'aisle'), $money) : $money;
    }

    /**
     * The price line for one alert row. The first row loads every listing in the page's list with one
     * API call; later rows read from that. Returns $text when the API has nothing better.
     *
     * @param array<string,mixed> $item
     */
    function aisle_alert_price_text(string $text, array $item): string
    {
        static $rows = null;
        $id = (int) ($item['pk_i_id'] ?? 0);
        if ($id < 1) {
            return $text;
        }
        if ($rows === null) {
            $ids = [$id];
            foreach ((array) \View::getInstance()->_get('items') as $other) {
                $ids[] = (int) (is_array($other) ? ($other['pk_i_id'] ?? 0) : 0);
            }
            $ids  = array_slice(array_values(array_unique(array_filter($ids))), 0, 50);
            $body = aisle_api('listings', ['ids' => implode(',', $ids), 'limit' => count($ids), 'fields' => AISLE_CARD_FIELDS]);
            $rows = [];
            foreach ((array) ($body['data'] ?? []) as $row) {
                if (is_array($row) && isset($row['id'])) {
                    $rows[(int) $row['id']] = $row;
                }
            }
        }
        $line = isset($rows[$id]) ? aisle_listing_price_text($rows[$id]) : '';

        return $line !== '' ? $line : $text;
    }

    /**
     * One product card from one API listing. Ask the API for `include=product` so the deal tag,
     * was-price and stock line can show; without it the card shows the price only.
     *
     * Options: `eager` (bool) loads the photo at once instead of lazily.
     *
     * @param array<string,mixed> $listing
     * @param array<string,mixed> $opts
     */
    function aisle_card(array $listing, array $opts = []): string
    {
        $title = (string) ($listing['title'] ?? '');
        $url   = (string) ($listing['url'] ?? '#');
        $price = is_array($listing['price'] ?? null) ? $listing['price'] : null;
        $photo = $listing['photos'][0] ?? null;
        $thumb = is_array($photo) ? (string) ($photo['preview'] ?? $photo['thumbnail'] ?? '') : '';
        $small = is_array($photo) ? (string) ($photo['thumbnail'] ?? '') : '';

        $variants = $listing['product']['variants'] ?? [];
        $variant  = is_array($variants) && isset($variants[0]) && is_array($variants[0]) ? $variants[0] : [];

        $shown  = aisle_listing_price($listing);
        $cur    = $shown['currency'];
        $now    = $shown['now'];
        $lead   = $shown['lead'] ?? $variant;
        $from   = $shown['from'];
        $priced = $shown['priced'];
        $was     = isset($lead['compare_at']) && is_numeric($lead['compare_at']) ? (float) $lead['compare_at'] : 0.0;
        $on_sale = $was > $now && $now > 0 && ($lead['on_sale'] ?? true) !== false;
        $off     = $on_sale ? (int) round((1 - $now / $was) * 100) : 0;

        // A low count is for the whole product: every variant on sale is low, and the note adds them up.
        $low_left = 0;
        $selling  = array_filter(is_array($variants) ? $variants : [], static fn ($row): bool => is_array($row) && ($row['in_stock'] ?? true) !== false);
        if ($selling !== []) {
            $lows = array_map(static fn (array $row): int => is_numeric($row['low_stock'] ?? null) ? (int) $row['low_stock'] : 0, $selling);
            if (min($lows) > 0) {
                $low_left = array_sum($lows);
            }
        } elseif (is_numeric($listing['product']['low_stock'] ?? null)) {
            $low_left = (int) $listing['product']['low_stock'];
        }
        $out      = $variants !== [] && ($variant['in_stock'] ?? true) === false;

        if (!function_exists('aisle_stars')) {
            require_once AISLE_DIR . '/common/stars.php';
        }
        $rating     = is_array($listing['rating'] ?? null) ? $listing['rating'] : [];
        $rate_count = (int) ($rating['count'] ?? 0);
        $rate_avg   = isset($rating['average']) && is_numeric($rating['average']) ? (float) $rating['average'] : null;
        $id         = (int) ($listing['id'] ?? 0);

        // Quick add only when there is nothing to choose: one variant, in stock.
        $quick = is_array($variants) && count($variants) === 1 && ($variant['in_stock'] ?? true) !== false && (int) ($variant['id'] ?? 0) > 0 ? (int) $variant['id'] : 0;

        // More than one variant and one in stock: the shopper has to choose, so the button opens the product.
        $choose = is_array($variants) && count($variants) > 1 && in_array(true, array_column($variants, 'in_stock'), true);

        // Only the first four photos of a page load at once; the rest wait their turn.
        static $eager_count = 0;
        $eager        = !empty($opts['eager']) && $eager_count++ < 4;

        ob_start();
        ?>
<article class="card">
    <div class="ph">
        <?php if ($thumb !== '') { ?>
            <img src="<?php echo osc_esc_html($thumb); ?>"<?php if ($small !== '' && $small !== $thumb) { ?> srcset="<?php echo osc_esc_html($small); ?> 240w, <?php echo osc_esc_html($thumb); ?> 800w" sizes="<?php echo $eager ? '' : 'auto, '; ?>(min-width: 981px) <?php echo !empty($opts['catalogue']) ? 'min(218px, calc(25vw - 92px))' : 'min(289px, calc(25vw - 21.5px))'; ?>, (min-width: 701px) calc(33.33vw - 23px), calc(50vw - 22px)"<?php } ?> alt="" loading="<?php echo $eager ? 'eager' : 'lazy'; ?>" decoding="async">
        <?php } else { ?>
            <span class="ph-none" aria-hidden="true"><svg class="ico"><use href="#i-bag"/></svg></span>
        <?php } ?>
        <?php if ($off >= 1) { ?>
            <span class="deal off num"><?php echo osc_esc_html('−' . $off . '%'); ?></span>
        <?php } ?>
        <?php if ($quick > 0) { ?>
            <button class="btn btn-primary quick" type="button" data-quick-add="<?php echo $quick; ?>"><?php _e('Add to cart', 'aisle'); ?></button>
        <?php } ?>
        <?php if ($choose) { ?>
            <a class="btn btn-primary quick" href="<?php echo osc_esc_html($url); ?>"><?php _e('Choose options', 'aisle'); ?></a>
        <?php } ?>
        <?php if ($id > 0) { ?>
            <button class="iconbtn fav" type="button" data-fav="<?php echo $id; ?>" aria-pressed="false" aria-label="<?php echo osc_esc_html(sprintf(__('Save %s', 'aisle'), $title)); ?>"><?php echo aisle_icon('heart', true); ?></button>
        <?php } ?>
    </div>
    <a class="t" href="<?php echo osc_esc_html($url); ?>"><?php echo osc_esc_html($title); ?></a>
    <div class="card-details">
        <?php if ($price !== null) { ?>
            <div class="price">
                <b><?php echo $priced !== [] ? '<span class="num">' . osc_esc_html($from ? sprintf(__('From %s', 'aisle'), aisle_money((string) $now, $cur)) : aisle_money((string) $now, $cur)) . '</span>' : aisle_price($price); ?></b>
                <?php if ($on_sale) { ?>
                    <s class="num"><?php echo osc_esc_html(aisle_money((string) $lead['compare_at'], $cur)); ?></s>
                <?php } ?>
            </div>
        <?php } ?>
        <?php if ($out) { ?>
            <span class="soldout"><?php _e('Out of stock', 'aisle'); ?></span>
        <?php } elseif ($low_left > 0) { ?>
            <span class="low num"><?php echo osc_esc_html(sprintf(__('Only %d left', 'aisle'), $low_left)); ?></span>
        <?php } ?>
        <?php if ($rate_count > 0 && $rate_avg !== null && aisle_ratings_on()) { ?>
            <div class="meta"><?php echo aisle_stars($rate_avg, $rate_count); ?></div>
        <?php } ?>
    </div>
</article>
        <?php
        return (string) ob_get_clean();
    }
}
