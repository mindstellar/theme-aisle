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
function aisle_guest_checkout(): bool
{
    return $GLOBALS['testGuestOn'];
}
function aisle_icon(string $name, bool $small = false): string
{
    return '';
}
function aisle_checkout_url(): string
{
    return '/checkout';
}
function osc_core_url(string $name, array $args = []): string
{
    return '/index.php?page=billing&action=guest_checkout';
}
function osc_show_captcha(string $context = ''): void
{
    echo $GLOBALS['testCaptcha'];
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
    'the checkout form posts'        => isset($form[0]) && str_contains($form[0], 'method="post"'),
    'Place order starts disabled'    => isset($place[0]) && preg_match('#\sdisabled[\s>]#', $place[0]) === 1,
    'the payment step has its own line for an order that costs nothing' => preg_match('#data-step="payment".*<p[^>]*data-free-pay role="status"></p>#s', $html) === 1,
    'a signed-in buyer\'s page is not a guest page' => !str_contains($form[0], 'data-guest-url') && !str_contains($html, 'data-captcha') && str_contains($html, 'readonly'),
    'a guest with the setting on gets the checkout' => str_contains($guestOn, 'data-checkout') && !str_contains($guestOn, 'co-gate'),
    'it posts to core\'s guest checkout' => isset($guestForm[0]) && str_contains($guestForm[0], 'data-guest-url="/index.php?page=billing&amp;action=guest_checkout"'),
    'the e-mail is typed, with its help line' => isset($guestEmail[0]) && !str_contains($guestEmail[0], 'readonly') && str_contains($guestOn, 'No account needed.'),
    'there is a sign-in line' => str_contains($guestOn, 'co-signin'),
    'no saved addresses, no Save box' => !str_contains($guestOn, 'data-address-picker') && !str_contains($guestOn, 'save_address'),
    'the captcha block sits above Place order' => ($c = strpos($guestOn, 'data-captcha')) !== false && $c < strpos($guestOn, 'data-place'),
    'the free-order notice is there, hidden' => preg_match('#<div class="co-free" data-free-account hidden>.*Free orders need an account#s', $guestOn) === 1,
    'no captcha provider, no captcha block' => !str_contains($guestNoCaptcha, 'data-captcha'),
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
