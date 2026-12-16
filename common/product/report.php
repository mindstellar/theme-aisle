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

// Report button for a listing. Core handles the post; the seller does not see it on their own listing.
if (osc_is_web_user_logged_in() && osc_logged_user_id() === osc_item_user_id()) {
    return;
}
$aisle_reasons = [
    'spam'      => __('Spam or misleading listing', 'aisle'),
    'badcat'    => __('Wrong category', 'aisle'),
    'repeated'  => __('Duplicated listing', 'aisle'),
    'expired'   => __('Expired', 'aisle'),
    'offensive' => __('Offensive content', 'aisle'),
];
?>
<details class="report">
    <summary class="btn btn-ghost"><span><?php _e('Report', 'aisle'); ?></span></summary>
    <form class="report-form" action="<?php echo osc_esc_html(osc_base_url(true)); ?>" method="post" id="mask_as_form">
        <?php echo aisle_language_field(); ?>
        <input type="hidden" name="page" value="item">
        <input type="hidden" name="action" value="mark">
        <input type="hidden" name="id" value="<?php echo (int) osc_item_id(); ?>">
        <label for="report-as"><?php _e('Report this listing', 'aisle'); ?></label>
        <select name="as" id="report-as">
            <?php foreach ($aisle_reasons as $aisle_code => $aisle_label) { ?>
                <option value="<?php echo osc_esc_html($aisle_code); ?>"><?php echo osc_esc_html($aisle_label); ?></option>
            <?php } ?>
        </select>
        <?php if (osc_recaptcha_reports_enabled() && osc_captcha_enabled()) {
            osc_show_captcha('report');
        } ?>
        <button type="submit" class="btn btn-primary"><span><?php _e('Submit report', 'aisle'); ?></span></button>
    </form>
</details>
