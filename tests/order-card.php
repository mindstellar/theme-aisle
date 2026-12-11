<?php
/*
 * This file is part of Aisle, a Shopclass (Mindstellar) theme.
 * Copyright (c) 2026 Navjot Tomer (Mindstellar) and contributors
 *
 * Distributed under the GNU General Public License v3.0 or later. See LICENSE.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/**
 * cart/order-card.php: a free order taken back reads Cancelled, a paid one Refunded.
 * cart/order.php: a guest opens an order by its key; a bad key, an old key and a missing order
 * all read the same "gone" page.
 * Usage:  php tests/order-card.php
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
function aisle_icon(string $name, bool $small = false): string
{
    return '';
}
function osc_contact_url(): string
{
    return '/contact';
}
function osc_format_date(string $date, string $format = ''): string
{
    return $date;
}
function osc_address_text(array $address): string
{
    return '';
}

function osc_user_login_url(string $back = ''): string
{
    return '/login';
}
function osc_route_url(string $name, array $args = []): string
{
    return '/orders/' . ($args['id'] ?? 0);
}
function osc_billing_orders_url(): string
{
    return '/orders';
}
function osc_is_web_user_logged_in(): bool
{
    return false;
}
function aisle_asset(string $file): string
{
    return '/' . $file;
}
function aisle_api_failed(bool $mark = false): bool
{
    return false;
}
function aisle_api_error(bool $wrap = false): string
{
    return '';
}
function osc_base_url(bool $withIndex = false): string
{
    return $withIndex ? '/index.php' : '/';
}
function osc_csrf_token_form(): string
{
    return '<input type="hidden" name="CSRFName" value="n"><input type="hidden" name="CSRFToken" value="t">';
}
function osc_billing_guest_account_offer(int $orderId): void
{
    echo '<section class="osc-claim"></section>';
}
/** Reads of the API, as the page makes them; the test sets what each path answers. */
function aisle_api(string $path, array $query = []): ?array
{
    $GLOBALS['testReads'][] = $path . ($path !== 'listings' && $query !== [] ? '?' . http_build_query($query) : '');

    return $GLOBALS['testAnswers'][$path] ?? null;
}
final class Params
{
    public static array $values = [];

    public static function getParamInt(string $name): int
    {
        return (int) (self::$values[$name] ?? 0);
    }

    public static function getParam(string $name): string
    {
        return (string) (self::$values[$name] ?? '');
    }

    public static function getParamString(string $name, bool $xss = true, bool $quotes = true, bool $trim = true): string
    {
        $value = self::$values[$name] ?? '';

        return is_string($value) ? $value : '';
    }
}

require dirname(__DIR__) . '/cart/order-card.php';

$card = static fn (string $gateway): string => aisle_order_card(
    ['id' => 7, 'number' => '#7', 'kind' => 'goods', 'status' => 'refunded', 'gateway' => ['id' => $gateway, 'name' => $gateway], 'lines' => []],
    ['variants' => [], 'downloads' => []]
);
/** The order page for a visitor with no account. */
$page = static function (array $params, array $answers): array {
    Params::$values         = $params;
    $GLOBALS['testReads']   = [];
    $GLOBALS['testAnswers'] = $answers;
    http_response_code(200);
    ob_start();
    (static function (): void {
        require AISLE_DIR . '/cart/order.php';
    })();

    return [(string) ob_get_clean(), http_response_code(), $GLOBALS['testReads']];
};
$guestOrder = ['id' => 7, 'number' => '#7', 'kind' => 'goods', 'status' => 'pending', 'buyer' => ['email' => 'anna<b>@example.com', 'name' => 'Anna', 'guest' => true], 'gateway' => ['id' => 'stripe', 'name' => 'Card'], 'can_pay' => true, 'can_cancel' => true, 'lines' => [
    ['kind' => 'item', 'title' => 'Mug', 'qty' => 1, 'listing' => ['id' => 4], 'amount' => ['formatted' => '10']],
]];
$listing = ['data' => [['id' => 4, 'product' => ['variants' => []], 'ext' => ['digital-goods' => ['downloads' => [['name' => 'a.pdf', 'url' => 'https://x.test/a.pdf']]]]]]];
[$open, $openStatus, $openReads] = $page(['id' => 7, 'key' => 'abc.def', 'placed' => 1], ['guest/orders/7' => ['data' => $guestOrder], 'listings' => $listing]);
$paidOrder = ['status' => 'paid', 'paid_at' => '2026-12-01', 'can_pay' => false] + $guestOrder;
[$paidPage] = $page(['id' => 7, 'key' => 'abc.def'], ['guest/orders/7' => ['data' => $paidOrder], 'listings' => $listing]);
$withFiles = aisle_order_card($paidOrder, ['variants' => [], 'downloads' => [4 => [['name' => 'a.pdf', 'url' => 'https://x.test/a.pdf']]]]);
[$gone, $goneStatus, $goneReads] = $page(['id' => 7, 'key' => 'bad'], []);
[$bare, $bareStatus, $bareReads] = $page(['id' => 7], ['guest/orders/7' => ['data' => $guestOrder]]);
[$odd, $oddStatus, $oddReads]    = $page(['id' => 7, 'key' => '"><script>'], ['guest/orders/7' => ['data' => $guestOrder]]);
$warned = false;
set_error_handler(static function () use (&$warned): bool {
    $warned = true;

    return true;
});
[, , $listReads] = $page(['id' => 7, 'key' => ['x']], ['guest/orders/7' => ['data' => $guestOrder]]);
restore_error_handler();
$noBuyer = $guestOrder;
unset($noBuyer['buyer']);
[$older] = $page(['id' => 7, 'key' => 'abc.def'], ['guest/orders/7' => ['data' => $noBuyer], 'listings' => $listing]);
$checks = [
    'a free order reads Cancelled' => str_contains($card('none'), 'Cancelled') && !str_contains($card('none'), 'Refunded'),
    'a paid order reads Refunded'  => str_contains($card('stripe'), 'Refunded') && !str_contains($card('stripe'), 'Cancelled'),
    'with its key the order is read from the guest route' => $openReads[0] === 'guest/orders/7?key=abc.def',
    'and never from the account route' => !in_array('account/orders/7', $openReads, true),
    'the card is drawn, with Pay now and Cancel' => str_contains($open, 'data-pay-order="7"') && str_contains($open, 'data-cancel-order="7"'),
    'the key rides on the card\'s wrapper for the script' => str_contains($open, 'data-guest-key="abc.def"'),
    'it names the e-mail the details went to, escaped' => str_contains($open, 'We sent the order details to <b>anna&lt;b&gt;@example.com</b>'),
    'a core with no buyer on the read says your e-mail' => str_contains($older, 'We sent the order details to <b>your e-mail</b>'),
    'the form for pay and cancel while the API is off carries the order, its key and CSRF' => (bool) preg_match('#<form class="nocsrf" method="post" action="/index.php" data-guest-post hidden>.*name="CSRFToken".*name="action" value="".*name="id" value="7".*name="key" value="abc.def"#s', $open),
    'a key sent as a list reads nothing and warns of nothing' => $listReads === [] && !$warned,
    'it shows the thank-you line' => str_contains($open, 'acct-thanks'),
    'core\'s account block is placed' => str_contains($open, 'class="osc-claim"'),
    'the privacy line is there' => str_contains($open, 'Anyone with the link to this page can see this order.'),
    'no account menu and no All your orders' => !str_contains($open, 'acct-nav') && !str_contains($open, 'All your orders'),
    'downloads are not listed, though a signed-in buyer\'s paid card would list them' => str_contains($withFiles, 'a.pdf') && !str_contains($paidPage, 'a.pdf') && !str_contains($paidPage, 'Digital download'),
    'a bad key reads the gone page' => str_contains($gone, 'This link no longer works') && !str_contains($gone, 'data-order=') && $goneStatus === 404,
    'a missing order looks the same' => $gone === $page(['id' => 99, 'key' => 'bad'], [])[0],
    'no key and no sign-in is the sign-in page, with no read' => str_contains($bare, 'Sign in to see your order.') && $bareReads === [] && !str_contains($bare, 'data-order='),
    'a key with markup in it is not read' => $oddReads === [] && !str_contains($odd, '<script>'),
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
