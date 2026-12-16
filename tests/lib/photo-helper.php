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
 * Defines core's real osc_resource_image_data() and osc_resource_image() for a test, cut from the
 * core checkout named by SHOPCLASS_CORE, so the markup under test is what core prints.
 */

$core = getenv('SHOPCLASS_CORE') ?: dirname(__DIR__, 3) . '/shopclass';
$src  = (string) file_get_contents($core . '/oc-includes/osclass/helpers/hItems.php');
$from = strpos($src, 'function osc_resource_image_data(');
$to   = strpos($src, 'function osc_reset_resources(');
if ($from === false || $to === false) {
    fwrite(STDERR, "core has no osc_resource_image(); set SHOPCLASS_CORE\n");
    exit(1);
}
// The helpers size REST photos with core's PhotoSizes class.
require_once $core . '/oc-includes/vendor/autoload.php';
// Cut at the docblock that starts the next function.
$body = substr($src, $from, $to - $from);
$body = substr($body, 0, (int) strrpos($body, '/**'));
if (!function_exists('osc_resource_alt')) {
    function osc_resource_alt(): string
    {
        return '';
    }
}
eval($body);
