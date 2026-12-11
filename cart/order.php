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

// One order, at orders/<id>. Rendered by core's custom route inside the shop header and footer.
require_once AISLE_DIR . '/cart/order-card.php';

$aisle_css = aisle_asset('css/account.css');
$aisle_id  = Params::getParamInt('id');
$aisle_key = Params::getParamString('key', false, false, false);
if (preg_match('/^[A-Za-z0-9_.~-]{1,1024}$/', $aisle_key) !== 1) {
    $aisle_key = '';
}

// A guest opens an order by its link: the key is the only proof, and any refusal is the same "gone" page.
$aisle_guest_order = null;
if ($aisle_key !== '' && $aisle_id > 0 && function_exists('osc_billing_guest_account_offer')) {
    $aisle_guest_body  = aisle_api('guest/orders/' . $aisle_id, ['key' => $aisle_key]);
    $aisle_guest_order = is_array($aisle_guest_body['data'] ?? null) ? $aisle_guest_body['data'] : null;
    if (!headers_sent()) {
        header('Cache-Control: private, no-store');
        header('Referrer-Policy: no-referrer');
        header('X-Robots-Tag: noindex');
    }
}

if ($aisle_guest_order !== null) {
    $aisle_extras = aisle_order_extras([$aisle_guest_order]);
    $aisle_extras['downloads'] = [];
    ?>
<link rel="stylesheet" href="<?php echo osc_esc_html($aisle_css); ?>">
<div class="wrap">
    <div class="gorder">
        <h1><?php echo osc_esc_html(sprintf(__('Order %s', 'aisle'), (string) $aisle_guest_order['number'])); ?></h1>
        <?php if (Params::getParamInt('placed') === 1) { ?>
            <p class="acct-thanks" role="status"><?php echo aisle_icon('check', true); ?><span><?php echo osc_esc_html(aisle_order_thanks($aisle_guest_order)); ?></span></p>
        <?php } ?>
        <?php $aisle_sent_to = (string) ($aisle_guest_order['buyer']['email'] ?? ''); ?>
        <p class="gorder-sent"><?php echo sprintf(osc_esc_html(__('We sent the order details to %s, with a link back to this page.', 'aisle')), '<b>' . osc_esc_html($aisle_sent_to !== '' ? $aisle_sent_to : __('your e-mail', 'aisle')) . '</b>'); ?></p>
        <div data-orders data-guest-key="<?php echo osc_esc_html($aisle_key); ?>">
            <?php echo aisle_order_card($aisle_guest_order, $aisle_extras, ['key' => $aisle_key]); ?>
        </div>
        <?php // With the REST API off, Pay now and Cancel post this form to core's guest order actions instead. ?>
        <form class="nocsrf" method="post" action="<?php echo osc_esc_html(osc_base_url(true)); ?>" data-guest-post hidden>
            <?php echo osc_csrf_token_form(); ?>
            <input type="hidden" name="page" value="billing">
            <input type="hidden" name="action" value="">
            <input type="hidden" name="id" value="<?php echo (int) $aisle_id; ?>">
            <input type="hidden" name="key" value="<?php echo osc_esc_html($aisle_key); ?>">
        </form>
        <?php osc_billing_guest_account_offer($aisle_id); ?>
        <p class="gorder-private"><?php echo aisle_icon('lock', true); ?><span><?php _e('Anyone with the link to this page can see this order. Do not share it.', 'aisle'); ?></span></p>
    </div>
</div>
<script type="application/json" id="aisle-orders-i18n"><?php echo json_encode(aisle_orders_i18n(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE); ?></script>
<script src="<?php echo osc_esc_html(aisle_asset('js/aisle-orders.js')); ?>" defer></script>
    <?php
    return;
}

if ($aisle_key !== '' && !osc_is_web_user_logged_in() && function_exists('osc_billing_guest_account_offer')) {
    if (aisle_api_failed()) {
        if (!headers_sent()) {
            http_response_code(503);
        }
        ?>
<link rel="stylesheet" href="<?php echo osc_esc_html($aisle_css); ?>">
<div class="wrap"><div class="gone"><h1><?php _e('Your order', 'aisle'); ?></h1><?php echo aisle_api_error(); ?></div></div>
        <?php
        return;
    }
    if (!headers_sent()) {
        http_response_code(404);
    }
    ?>
<link rel="stylesheet" href="<?php echo osc_esc_html($aisle_css); ?>">
<div class="wrap">
    <div class="gone">
        <h1><?php _e('This link no longer works', 'aisle'); ?></h1>
        <p><?php _e('This order now belongs to an account, or the link is too old. Sign in to see it. If you never made an account, ask us and we will send a new link.', 'aisle'); ?></p>
        <div class="row">
            <a class="btn btn-primary" href="<?php echo osc_esc_html(osc_user_login_url((string) osc_route_url('aisle-order', ['id' => $aisle_id]))); ?>"><?php _e('Sign in', 'aisle'); ?></a>
            <a class="btn btn-ghost" href="<?php echo osc_esc_html((string) osc_contact_url()); ?>"><?php _e('Contact us', 'aisle'); ?></a>
        </div>
    </div>
</div>
    <?php
    return;
}

if (!osc_is_web_user_logged_in()) {
    ?>
<link rel="stylesheet" href="<?php echo osc_esc_html($aisle_css); ?>">
<div class="wrap">
    <div class="acct-gate">
        <h1><?php _e('Your order', 'aisle'); ?></h1>
        <p><?php _e('Sign in to see your order.', 'aisle'); ?></p>
        <p><a class="btn btn-primary" href="<?php echo osc_esc_html(osc_user_login_url((string) osc_route_url('aisle-order', ['id' => $aisle_id]))); ?>"><?php _e('Sign in', 'aisle'); ?></a></p>
    </div>
</div>
    <?php
    return;
}

$aisle_body  = $aisle_id > 0 ? aisle_api('account/orders/' . $aisle_id) : null;
$aisle_order = is_array($aisle_body['data'] ?? null) ? $aisle_body['data'] : null;
?>
<link rel="stylesheet" href="<?php echo osc_esc_html($aisle_css); ?>">
<div class="wrap">
    <div class="acct">
        <?php echo aisle_account_nav('orders'); ?>
        <div>
            <?php if ($aisle_order === null && aisle_api_failed()) {
                if (!headers_sent()) {
                    http_response_code(503);
                } ?>
                <h1><?php _e('Your order', 'aisle'); ?></h1>
                <?php echo aisle_api_error(); ?>
            <?php } elseif ($aisle_order === null) {
                if (!headers_sent()) {
                    http_response_code(404);
                } ?>
                <h1><?php _e('Order not found', 'aisle'); ?></h1>
                <p class="acct-empty"><?php _e('We could not find that order in your account.', 'aisle'); ?> <a href="<?php echo osc_esc_html((string) osc_billing_orders_url()); ?>"><?php _e('See all your orders', 'aisle'); ?></a></p>
            <?php } else { ?>
                <h1><?php echo osc_esc_html(sprintf(__('Order %s', 'aisle'), (string) $aisle_order['number'])); ?></h1>
                <?php if (Params::getParamInt('placed') === 1) { ?>
                    <p class="acct-thanks" role="status"><?php echo aisle_icon('check', true); ?><span><?php echo osc_esc_html(aisle_order_thanks($aisle_order)); ?></span></p>
                <?php } ?>
                <div data-orders>
                    <?php echo aisle_order_card($aisle_order, aisle_order_extras([$aisle_order])); ?>
                </div>
                <p><a class="btn btn-ghost" href="<?php echo osc_esc_html((string) osc_billing_orders_url()); ?>"><?php _e('All your orders', 'aisle'); ?></a></p>
            <?php } ?>
        </div>
    </div>
</div>
<script type="application/json" id="aisle-orders-i18n"><?php echo json_encode(aisle_orders_i18n(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE); ?></script>
<script src="<?php echo osc_esc_html(aisle_asset('js/aisle-orders.js')); ?>" defer></script>
