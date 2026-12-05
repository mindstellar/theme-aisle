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

/**
 * A CSS colour for a colour name or hex value, or null when it is not one we know.
 */
function aisle_colour_css(string $value): ?string
{
    static $map = [
        'black' => '#1a1a1a', 'white' => '#ffffff', 'grey' => '#8a8f98', 'gray' => '#8a8f98', 'silver' => '#c0c4cc',
        'red' => '#d93025', 'cherry' => '#a4172f', 'burgundy' => '#6d1a2e', 'maroon' => '#6d1a2e', 'pink' => '#f08fb0',
        'orange' => '#f28c28', 'yellow' => '#f6c90e', 'sunflower' => '#f4b400', 'mustard' => '#d9a21b', 'gold' => '#c9a227',
        'green' => '#2e8b57', 'olive' => '#6b7a2c', 'sage' => '#9caf88', 'mint' => '#98d8b8', 'teal' => '#1f8a8a',
        'blue' => '#2b6cd9', 'navy' => '#1c2a5a', 'sky' => '#87ceeb', 'purple' => '#7b4bb7', 'lavender' => '#b9a5e0',
        'brown' => '#7a5230', 'tan' => '#c8a47e', 'beige' => '#d8c7a3', 'cream' => '#f3ead2', 'ivory' => '#f6f1e3', 'charcoal' => '#3a3d44',
    ];
    $key = mb_strtolower(trim($value));
    if (preg_match('/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/', $key) === 1) {
        return $key;
    }

    return $map[$key] ?? null;
}
