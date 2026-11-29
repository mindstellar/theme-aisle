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

global $aisle_listing;

// Description (HTML as the API gives it) and custom fields. Needs $aisle_listing from item.php.
$aisle_desc   = trim((string) ($aisle_listing['description'] ?? ''));
// A date comes as an RFC 3339 string and a date interval as {from, to}; other arrays are lists.
$aisle_date  = static fn (?string $d): string => $d === null || $d === '' ? '' : (function_exists('osc_format_date') ? (string) osc_format_date($d) : $d);
$aisle_value = static function (array $f) use ($aisle_date): string {
    $v = $f['value'] ?? '';
    if (is_array($v) && (array_key_exists('from', $v) || array_key_exists('to', $v))) {
        return implode(' – ', array_filter([$aisle_date($v['from'] ?? null), $aisle_date($v['to'] ?? null)], 'strlen'));
    }
    if (is_array($v)) {
        return implode(', ', array_map('strval', array_filter($v, 'is_scalar')));
    }
    if (($f['type'] ?? '') === 'date' && is_string($v)) {
        return $aisle_date($v);
    }

    return is_scalar($v) ? (string) $v : '';
};
$aisle_fields = [];
foreach ((array) ($aisle_listing['custom_fields'] ?? []) as $aisle_f) {
    if (is_array($aisle_f) && isset($aisle_f['name']) && $aisle_value($aisle_f) !== '') {
        $aisle_fields[] = ['name' => $aisle_f['name'], 'value' => $aisle_value($aisle_f)];
    }
}
if ($aisle_desc === '' && $aisle_fields === []) {
    return;
}
?>
<div class="accs">
    <?php if ($aisle_desc !== '') { ?>
        <details class="acc" open>
            <summary><?php _e('Details', 'aisle'); ?><?php echo aisle_icon('plus', true); ?></summary>
            <div class="rich"><?php echo $aisle_desc; ?></div>
        </details>
    <?php } ?>
    <?php if ($aisle_fields !== []) { ?>
        <details class="acc"<?php echo $aisle_desc === '' ? ' open' : ''; ?>>
            <summary><?php _e('Specifications', 'aisle'); ?><?php echo aisle_icon('plus', true); ?></summary>
            <div>
                <dl class="specs">
                    <?php foreach ($aisle_fields as $aisle_f) {
                        $aisle_v = $aisle_f['value']; ?>
                        <dt><?php echo osc_esc_html((string) $aisle_f['name']); ?></dt>
                        <dd><?php echo osc_esc_html($aisle_v); ?></dd>
                    <?php } ?>
                </dl>
            </div>
        </details>
    <?php } ?>
</div>
