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
 * cart/checkout.php: the form posts, so with scripts off the address and token never land in a
 * URL, and Place order starts disabled until the checkout script enables it. A guest sees the
 * checkout only when the shop allows guest checkout.
 * Usage:  php tests/checkout.php
 */

declare(strict_types=1);

define('ABS_PATH', '/');
define('AISLE_DIR', dirname(__DIR__));
require_once AISLE_DIR . '/inc/url.php';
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
function osc_user_login_url(string $back = ''): string
{
    return '/login';
}
function osc_register_account_url(string $back = ''): string
{
    return '/register';
}

function osc_is_web_user_logged_in(): bool
{
    return $GLOBALS['testSignedIn'];
}
function osc_billing_guest_checkout_enabled(): bool
{
    return $GLOBALS['testGuestOn'] && !$GLOBALS['testSignedIn'];
}
function osc_billing_guest_checkout_fields(array $opts = []): void
{
    if (!osc_billing_guest_checkout_enabled()) {
        return;
    }
    $part = (string) ($opts['part'] ?? '');
    echo '<div data-guest-checkout data-part="' . $part . '">'
        . ($part === 'email' ? '<input type="email" name="email" data-guest-email>' : '')
        . ($part === 'notice' ? '<div data-guest-account hidden></div>' . ($GLOBALS['testCaptcha'] !== '' ? '<div data-guest-captcha></div>' : '') : '')
        . '</div>';
}
function aisle_icon(string $name, bool $small = false): string
{
    return '';
}
function aisle_checkout_url(): string
{
    return '/checkout';
}
function aisle_api(string $path, array $query = []): ?array
{
    return ['data' => ['location' => ['country' => ['code' => 'US', 'name' => 'United States']]]];
}
function osc_get_countries(): array
{
    return [['pk_c_code' => 'US', 's_name' => 'United States']];
}
function aisle_asset(string $file): string
{
    return '/' . $file;
}
function aisle_order_placed_url(int $id): string
{
    return '/order?id=' . $id;
}
function osc_billing_orders_url(): string
{
    return '/orders';
}
function osc_home_url(): string
{
    return '/es/';
}
function osc_language_field(): string
{
    return '<input type="hidden" name="lang" value="es">';
}
function osc_base_url(bool $withIndex = false): string
{
    return 'http://shop.test/';
}
function osc_logged_user_email(): string
{
    return 'a@b.test';
}
function osc_address_picker(...$args): string
{
    return '';
}
function osc_address_form_script(...$args): string
{
    return '';
}
function osc_address_save_field(...$args): string
{
    return '';
}

/** The checkout page as a visitor sees it. */
$render = static function (bool $signedIn, bool $guestOn, string $captcha = ''): string {
    $GLOBALS['testSignedIn'] = $signedIn;
    $GLOBALS['testGuestOn']  = $guestOn;
    $GLOBALS['testCaptcha']  = $captcha;
    ob_start();
    (static function (): void {
        require AISLE_DIR . '/cart/checkout.php';
    })();

    return (string) ob_get_clean();
};
$html = $render(true, false);

preg_match('#<form class="co"[^>]*>#', $html, $form);
preg_match('#<button[^>]*data-place[^>]*>#', $html, $place);
$guestOn  = $render(false, true, '<div class="cf-turnstile"></div>');
$guestNoCaptcha = $render(false, true);
$guestOff = $render(false, false);
preg_match('#<form class="co"[^>]*>#', $guestOn, $guestForm);
preg_match('#<input[^>]*name="email"[^>]*>#', $guestOn, $guestEmail);
$checks = [
    'checkout keeps the language'     => substr_count($html, 'name="lang"') === 1,
    'continue shopping stays in Spanish' => str_contains($form[0] ?? '', 'data-shop="/es/"'),
    'the checkout form posts'        => isset($form[0]) && str_contains($form[0], 'method="post"'),
    'Place order starts disabled'    => isset($place[0]) && preg_match('#\sdisabled[\s>]#', $place[0]) === 1,
    'the payment step has its own line for an order that costs nothing' => preg_match('#data-step="payment".*<p[^>]*data-free-pay role="status"></p>#s', $html) === 1,
    'a signed-in buyer\'s page is not a guest page' => !str_contains($form[0], 'data-guest') && !str_contains($html, 'data-guest-checkout') && str_contains($html, 'readonly'),
    'a guest with the setting on gets the checkout' => str_contains($guestOn, 'data-checkout') && !str_contains($guestOn, 'co-gate') && str_contains($guestForm[0] ?? '', ' data-guest '),
    'core\'s sign-in line sits above the steps' => ($a = strpos($guestOn, 'data-part="signin"')) !== false && $a < strpos($guestOn, 'data-step="contact"'),
    'core\'s e-mail field is in the Contact step' => ($b = strpos($guestOn, 'data-part="email"')) !== false && $b > strpos($guestOn, 'data-step="contact"') && $b < strpos($guestOn, 'data-step="address"') && isset($guestEmail[0]) && !str_contains($guestEmail[0], 'readonly'),
    'no saved addresses, no Save box' => !str_contains($guestOn, 'data-address-picker') && !str_contains($guestOn, 'save_address'),
    'core\'s notice and security check sit above Place order' => ($c = strpos($guestOn, 'data-part="notice"')) !== false && $c < strpos($guestOn, 'data-place'),
    'the theme prints no guest rules of its own' => !str_contains($guestOn, 'data-guest-url') && !str_contains($guestOn, 'data-free-account') && !str_contains($guestOn, 'osc-guest-checkout-captcha'),
    'a guest with the setting off gets the sign-in gate' => str_contains($guestOff, 'co-gate') && !str_contains($guestOff, 'data-checkout'),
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
