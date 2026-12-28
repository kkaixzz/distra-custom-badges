# Custom Badges for Distra

Pick Discord-style badges to see on your own profile. It is a plugin for [Distra](https://github.com/Distra-client/Distra-iOS), a Discord client mod for iPhone.

**Only you see them, on your own device.** They are not real badges, they give no Nitro, boosts or other perks, and your Discord account is not touched. There is no way to share them with other people.

[Release notes](https://github.com/kkaixzz/distra-custom-badges/releases) | [Changelog](CHANGELOG.md) | [Report a problem](https://github.com/kkaixzz/distra-custom-badges/issues)

> **New plugin.** It passes simulated checks, but it has not been tested on a real iPhone yet. Please [say how it goes](https://github.com/kkaixzz/distra-custom-badges/issues).

## Badges

| Group | Badges |
| --- | --- |
| Discord | Staff, Partner, Moderator Programs Alumni, Bug Hunter (both levels), Early Verified Bot Developer, Active Developer, Early Supporter |
| HypeSquad | Events, Bravery, Brilliance, Balance |
| Nitro | Nitro, and Bronze to Opal |
| Server Boosting | All nine levels, 1 month to 2 years |
| More | Legacy Username, Completed a Quest, Orbs Apprentice |

## Install

You need [Distra](https://github.com/Distra-client/Distra-iOS) on your iPhone first. This plugin does not work in the normal Discord app.

1. Copy this address:

   ```
   https://raw.githubusercontent.com/kkaixzz/distra-custom-badges/main/
   ```

2. In Discord, go to **Settings > Distra > Plugins** and choose to install a plugin from a URL.
3. Paste the address in the plugin URL box and tap **Install**.
4. Make sure **Custom Badges** is turned on.

Opening the address in a browser shows an error. That is normal: it is a folder, and Distra finds the files inside it. You don't need to download anything from the Releases page.

## Use it

1. Open the settings of **Custom Badges**.
2. Turn on the badges you want.
3. Close and reopen your profile. If it still shows the old badges, tap **Reload Discord**.

Your choices are still there after a restart. Your real badges stay first, and a badge you really have is never added twice. Tap a custom badge and its name ends in "(custom, only you see it)".

## Turn it off or remove it

- **Clear all** in the settings turns every custom badge off.
- Turning the plugin off, or uninstalling it in **Settings > Distra > Plugins**, brings back your real profile.

## Compatibility

- Made for Distra on iOS, in the Vendetta plugin format. Other Vendetta-style clients are not tested.
- It relies on Discord's internal code, so a Discord update can break it. If that happens, no badges are added and the settings show a "Problem" row.

## Known limits

- Discord shows six badges and folds the rest into a **+N**.
- Discord's own profile and badge editing screens can show only your real badges.
- You can turn on another Nitro or boosting level next to a real one. Only the exact same badge is skipped, and plain **Nitro** is skipped if you have any real Nitro badge.
- Discord's newer activity badges, such as Game Time and Streaming, are not included.
- Distra also has its own **Fake Badges** plugin, which does show badges to other Distra users. This plugin is separate and never does that.

## Troubleshooting

| Problem | Try this |
| --- | --- |
| The badges don't show | Close and reopen your profile, then tap **Reload Discord** |
| A badge you turned on is missing | You may really have it already, or it is behind the **+N** |
| The settings show a "Problem" row | Tap **Try again**. If it stays, [open an issue](https://github.com/kkaixzz/distra-custom-badges/issues) with the text of that row |

## Is it safe?

This is an unofficial plugin. It is not affiliated with or endorsed by Discord or Distra. **Modified Discord clients are against Discord's Terms of Service**, so use it at your own risk.

The plugin makes no network requests of its own, has no tracking, does not read your login token and does not change your account. This repo has no copies of Discord's artwork: the plugin only names Discord's badge icons, and the Discord app loads the pictures from Discord the same way it does for real badges. All of the code is in [`index.js`](index.js).

Please don't use screenshots of custom badges to make people think you are Discord staff or a partner.

## What's in this repo

| File | What it is |
| --- | --- |
| [`index.js`](index.js) | The plugin itself |
| [`manifest.json`](manifest.json) | Name, description and a fingerprint of `index.js`, which Distra uses to notice updates |
| [`tests/test.js`](tests/test.js) | Automated checks against a simulated Discord. Run them with `node tests/test.js` |
| [`CHANGELOG.md`](CHANGELOG.md) | What changed in each version |

There is no build step. After editing `index.js`, put its new SHA-256 in `hash` in `manifest.json`, or Distra won't see the update.
