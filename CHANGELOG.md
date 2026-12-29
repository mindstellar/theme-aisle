# Changelog

## Unreleased

### Changed

- Share tags and JSON-LD come from Shopclass 7.3; the theme no longer prints its own. Requires Shopclass 7.3.0.
- `common/jsonld.php` is gone. A child theme with its own `common/head-seo.php` must stop loading it.
- Cards and the product page load the photo size that fits the screen. The theme suggests 4:5 photo sizes.

## 1.5.0

### Changed

- Links and forms keep the visitor's language on Shopclass 7.3 and later.
- Requires Shopclass 7.2.0.beta2.
- Account pages use the grouped menu, with Wishlist and Your orders.
- The account menu opens from the Menu row on phones.
- Role requests open across the full row.

### New

- Shoppers can report a product from its page. Sellers cannot report their own products.
- Guests can check out and reopen their order from its link.
- Order cards show the return window, return status and when another request is allowed.

### Fixed

- Pay and cancel actions work on the order page.
- Guest checkout shows the shop's reason for refusing an order.
- Guest checkout no longer tries to load saved answers from a previous order.

## 1.4.5

### Fixed

- Checkout asks for no payment method when the total is 0 (needs Shopclass 7.1.7).

## 1.4.4

### Changed

- Shortened the phone product gallery and gave Buy now an outline.
- Added labelled product colour swatches.
- Named the sale page Deals and made its filters removable on phones.
- Aligned card prices and removed the duplicate discount.
- Hid automatic product tags on custom hero images.
- Simplified catalogue pagination and hid completed progress bars.
- Darkened light-mode form borders and brightened dark-mode borders.
- Enlarged the cart quantity and Remove buttons.
- Labelled the mobile checkout link “View order summary”.
- Matched product image sizes to the card grid.
- Simplified products’ empty review sections.
- Ended the order progress line at the last completed step.

## 1.4.3

### Changed
- The bundled hero photo, icons and screenshot are replaced with images whose source is recorded in `img/SOURCES.md`.

## 1.4.2

### Fixed
- Checkout with scripts off no longer puts your address in the page address, and Place order waits for the checkout script.
- The total includes the payment method's fee before you can place the order.
- An item added while the cart was being priced is no longer dropped.
- The cart is cleared when another account signs in on the same browser.
- Show more reviews works with friendly URLs off.
- Date and date range specifications show as dates, without a PHP warning.

## 1.4.1

### Changed
- Needs Shopclass 7.1.0.rc1 or newer, for its `listing_row_price` filter.

### Fixed
- The price-drop alert on the Alerts page shows the lowest variant price, "From €15", like the cards.

## 1.4.0

### New
- Home section texts, ways to pay, the announcement and the footer note are set per language; the old single values move to every language.
- The logo, footer, menu and maintenance page use the site title of the visitor's language.

## 1.3.1

### Fixed
- Cards, the wishlist and alerts show the lowest variant price, "From €15", when variants have their own prices.
- The star count says ratings, so it matches the reviews listed.
- Cash on delivery orders say "You pay when it arrives" instead of the bank-transfer text.
- Cancelling an order hides How to pay and the address at once.
- Order e-mails sent from the admin use the friendly order link.

## 1.3.0

### New
- The order page shows a Processing step, a Partly shipped note and one block per parcel with its tracking link.
- The Invoice button opens the numbered invoice when the shop issues one, and credit notes are listed under the order.
- Checkout shows the extra fields the shop asks for, such as a buyer tax number, and fills them from the last order.

### Fixed
- Opening checkout with a saved address no longer places the order by itself; Enter in an address field does not place it either.
- The product page's back-in-stock and price-drop buttons work again.
- The flash message's close button no longer touches the text.

## 1.2.0

### Changed
- Checkout and the address book use core's address rules, labels and State list, so Aisle drops its PIN code and 8-digit phone checks.
- The product delivery box uses the country's own postcode label, pattern and example.
- Setup copy and examples no longer assume one country; Razorpay is no longer recommended, only listed as a payment option.

## 1.1.0

### New
- Aisle works as a parent theme for a child theme.
- A sold-out choice shows Notify me in place of Add to cart.

### Changed
- An applied coupon stays through a reload and a new sign-in.
- The address book's State is a list of the country's regions.
- A placed order opens its own order page.
- The maintenance page shows the owner's message, brand colour and colour scheme.

### Fixed
- A cart of downloads places its order without a delivery method.
- The cart drawer shows the site's reason when it refuses an item.

## 1.0.0

Ships with Shopclass 7.1 as its shop theme. Needs Shopclass 7.1.0 or newer.

### New

- A web manifest and app icons, so a phone can add the shop to its home screen.
- Page view transitions and a fly-to-cart motion; both are off under reduced motion.
- Shop events (product view, add to cart, checkout steps, purchase, search) go to a page queue and a browser event for analytics plugins. The theme itself sends nothing.
- The newsletter form shows a status line after sign-up and posts to the Shop emails plugin when it is on.
- The theme recommends the Shop emails and Analytics plugins.

### Changed

- "Your orders" in the account menu is added only when core has not added it already.
- The theme's styles are inlined in the page head, so the first paint waits on no stylesheet.
- Pages ask the API only for the listing members they show, and the category head reuses the page's list, so home, category and product pages run about half the database statements.
- The home hero is a smaller WebP with two sizes, and product photos use `srcset`.
- A failed API read shows a retry line, not an empty state or a 404.
- Long names, right-to-left pages, slow networks, hover, focus and tap targets are hardened.
- The cart reads its line and quantity limits from the site, not from its own copy.
- Product cards load the thumbnail on phones; desktop keeps the larger preview.
- Home sections store site paths for images and links, so a moved or renamed site keeps them.

### Fixed

- The customiser preview turns `*word*` into an em as the page does, and an empty heading shows its default.
- Link fields refuse backslashes and control characters.
- The home sections migration copies the hero photo, button labels and links.

## 0.5.0

### New

- Appearance, Customise: edit the home page with a live preview, as a draft until Publish.
- The home page is built from sections: hero, categories, products, promise, banner, featured product, reviews and newsletter.
- Hide, show and reorder sections here or on Manage widgets.
- Fonts: Fraunces + Inter and System fonts beside the default pair, served from your site.
- Logo, dark logo and logo height settings.
- Dev site seed: banner, reviews and newsletter sections, Deals hidden, logos, Fraunces + Inter and Marigold. Shots for the customiser.

### Changed

- The home hero and promise texts are now section fields. Existing values are copied on update.

## 0.4.0

### New

- Product page: PIN code box with the delivery date, free-delivery threshold and cash on delivery (needs the Shipping plugin).
- Checkout: coupon field with an applied row, Express delivery, the PIN sent with the quote, and PIN and coupon errors shown on their field.
- Checkout and orders: "Includes GST" note for tax inside the price; tax added on top shows as a row.
- Dev site seed: Shipping, Tax, Promotions and Tax GST plugins with an India zone, GST, WELCOME10 and a first-order offer.

### Changed

- The signed-in cart is saved by core's `account/cart`; the theme's own cart routes are gone.
- The theme recommends the shipping, tax, promotions, razorpay and digital-goods plugins.

## 0.3.0

### New

- Cart: header badge, drawer with a free-delivery meter, Add to cart, Buy now and quick add on cards; saved to the account when signed in.
- Checkout: contact, address, delivery and payment on one page, with a priced summary.
- Your orders and an order page: tracker, lines, tracking link, invoice, Buy again, Cancel and file downloads.
- Your orders in the account menu.
- Dev site seed: billing, three orders for the demo shopper and a PDF download.

### Changed

- The reviews link on the product page reads "Rate this product".

## 0.2.0

### New

- Variants: Colour and Size pickers with price, stock and photo per choice, and Notify me and price-drop alerts.
- Reviews: rating line, score and bars, review cards, Show more and a write-a-review form.
- Stars on cards and AggregateRating and Review JSON-LD.
- Wishlist: hearts on cards and the product page, header count and a Wishlist page.
- Filters: option swatches and chips, multi-select custom fields, one applied chip per value.
- Setting "Filters by option".
- Dev site seed: a tee with Colour and Size, reviews, a wishlist and a stock alert.

## 0.1.0

### New

- Theme set-up: shop mode manifest, design tokens, light and dark, header, footer, product card and settings page.
- Home page: hero, category row, deals, promises and new in.
- Category and search pages: filters, applied chips, sort, Show more and numbered pages.
- Product page: gallery with zoom, price and stock line, details, share, related and recently viewed.
- Search suggestions, scheme toggle and phone menu.
- Page head from the SEO route, JSON-LD and static pages.
- Dev site, seed data and screenshot scripts in `bin/`.
- English translation template.
