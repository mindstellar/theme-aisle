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
 * Adds the Wishlist entry to the account menu and lets an order's own page light "Your orders".
 *
 * @param mixed $options entries from `user_menu_filter`
 *
 * @return array<int|string,mixed>
 */
function aisle_account_menu($options): array
{
    $options = is_array($options) ? $options : [];
    foreach ($options as $i => $option) {
        if (is_array($option) && ($option['class'] ?? '') === 'opt_billing_orders') {
            $options[$i]['match'] = array_merge((array) ($option['match'] ?? []), ['route:aisle-order']);
        }
    }
    $options[] = [
        'name'  => __('Wishlist', 'aisle'),
        'url'   => aisle_wishlist_url(),
        'class' => 'opt_wishlist',
        'order' => 35,
        'icon'  => 'heart',
        'match' => ['route:aisle-wishlist'],
    ];

    return $options;
}
