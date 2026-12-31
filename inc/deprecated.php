<?php
/*
 * This file is part of Aisle (Mindstellar).
 * Copyright (c) 2026 Navjot Tomer (Mindstellar) and contributors
 *
 * Distributed under the GNU General Public License v3.0 or later. See LICENSE.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/** Functions the theme no longer uses, kept for child themes. */

if (!function_exists('aisle_account_nav')) {
    /**
     * The account menu.
     *
     * @deprecated 1.5.0 Use osc_account_nav(), which finds the current page itself.
     *
     * @param string $current no longer used
     */
    function aisle_account_nav(string $current): string
    {
        return osc_account_nav();
    }
}
