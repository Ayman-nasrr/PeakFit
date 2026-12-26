# D6 Lighthouse Compare

## Lighthouse category scores

| Page | Device | Performance | Accessibility | Best Practices | SEO |
|---|---|---:|---:|---:|---:|
| Home | Mobile | 100 | 92.0 | 100 | 100 |
| Home | Desktop | 100 | 88.0 | 100 | 100 |
| Product Listing | Mobile | 100 | 96.0 | 100 | 100 |
| Product Details | Mobile | 100 | 93.0 | 100 | 100 |

## Before / after performance comparison

| Page | Device | Perf Before | Perf After | LCP Before | LCP After | CLS Before | CLS After | Size Before | Size After |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Home | Mobile | 99.0 | 100 | 1.7 s | 1.2 s | 0.005 | 0 | 117 KiB | 70 KiB |
| Home | Desktop | 100 | 100 | 0.5 s | 0.2 s | 0.001 | 0 | 117 KiB | 70 KiB |
| Product Listing | Mobile | 99.0 | 100 | 1.7 s | 0.9 s | 0 | 0.022 | 125 KiB | 78 KiB |
| Product Details | Mobile | 89.0 | 100 | 2.2 s | 1.2 s | 0.184 | 0.022 | 123 KiB | 77 KiB |

## Current loading metrics

| Page | Device | FCP | LCP | Speed Index | TBT | CLS | Transfer size |
|---|---|---:|---:|---:|---:|---:|---:|
| Home | Mobile | 0.9 s | 1.2 s | 0.9 s | 0 ms | 0 | Total size was 70 KiB |
| Home | Desktop | 0.2 s | 0.2 s | 0.2 s | 0 ms | 0 | Total size was 70 KiB |
| Product Listing | Mobile | 0.9 s | 0.9 s | 0.9 s | 0 ms | 0.022 | Total size was 78 KiB |
| Product Details | Mobile | 0.9 s | 1.2 s | 0.9 s | 0 ms | 0.022 | Total size was 77 KiB |

## Implemented improvements
1. Removed the remote Google Fonts CSS import and adopted a system-first font stack.
2. Replaced the nested CSS @import chain with one first-party stylesheet bundle.
3. Added asynchronous image decoding, high fetch priority and route-specific preload for the Product Details LCP image.
4. Replaced the short Product Details loading panel with a skeleton that reserves the page content area.
5. Reserved custom-element header height before JavaScript attaches, preventing a main-content layout shift.

The local demo runs from Project/Task5/PeakFit_Frontend using python -m http.server 5500, then open http://localhost:5500.

Lighthouse lab results may vary slightly between runs. Before and after use Lighthouse 13.7.0 and the same routes/device profiles.