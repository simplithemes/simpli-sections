# Storefront runtime
Place Adaptive page in an app-block-compatible section. Enable Simpli personalization in App embeds to personalize it. Publishing config alone does not place a block. Each page type has an independent live document. Default content renders from Liquid without waiting for the app, JavaScript, a pixel or an AI provider. Unpublished layouts produce no shopper-facing markup.

The embed loads the packaged adaptive-page.js. Regenerate after changing app/adaptive/runtime.js or audience-rules.js with npm run runtime. The core uses native DOM APIs, IntersectionObserver and Shopify consent signals. A separate recommendations asset loads for related or complementary blocks. It uses a 1.5-second request timeout and retains its catalog fallback on failure. The pixel runs independently of the DOM.

The automated gzip limit is 30 KiB. LCP, INP, CLS, request waterfall and actual theme rendering require comparative measurements on development themes with matching catalog, viewport, network, cache state and consent. No browser performance numbers are available yet.
