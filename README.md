# Usage Pace

## Tibo reset alerts

Open the bell beside the meter (mobile: Plugins → Usage) for the reset estimate, post time and original link. Hover over the bell or reset countdown for the full date, device time zone and UTC offset. The Codex card shows the announcement separately from each account's normal renewal.

The daemon checks [AIHOT](https://aihot.news/codex-reset) every ten minutes and fetches recent events when its revision changes. On failure it checks the explicit scheduled reset in [Codex Resets](https://codex-resets.com/). No model calls, X login or account data are required. See [AIHOT usage terms](https://aihot.news/agent?tab=api) before commercial use or redistribution.

The bell shows the next active announcement by Tibo. Open it to see the source and time zone. Banked credits are marked separately. Unknown timing is shown for up to 24 hours. When offline, previously cached announcements expire on schedule. No active announcement means no bell. First sync is silent. The plugin stores schedules and notification keys in `~/.paseo/plugin-data/usage-pace/schedules.json`. Notification times use Beijing time. Set an empty `sidebar-only` file there to mute alerts on secondary hosts.

## Usage meter

A better usage meter for Paseo: remaining-usage bars for every provider with a pace marker, a countdown to renewal and a full usage screen.

![Usage Pace compared with the built-in meter](assets/usage-pace-comparison.png)

## What is different

- The bar shows the remaining usage and empties as you use the limit.
- The pace marker shows where you should be with an even consumption up to the reset. The color follows your pace: green with margin, yellow close to the marker, red below it.
- The time to the renewal is shown next to the bar. Tap it to see the exact reset time.
- All providers, and the window you choose to pin at the bottom of the sidebar, are in one place.

<img src="assets/usage-pace-screen.png" width="360" alt="Usage Pace full screen">

## Install

This fork requires Paseo 0.22.1 or later.

```bash
paseo plugin install github:yuzhTHU/paseo-usage-pace
```

## Languages

English, Italian, Spanish, French, German, Portuguese, Japanese, Simplified Chinese, Korean, Russian, Dutch, Polish and Turkish. The translations have not been reviewed by native speakers.

## How it works

The plugin runs `paseo usage ls --json` and reads the usage data that Paseo already collects for each provider. It does not read any credentials and does not call the providers directly.

## License

MIT. See [LICENSE](LICENSE).
