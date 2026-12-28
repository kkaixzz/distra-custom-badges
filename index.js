(function () {
    "use strict";

    // Custom Badges for Distra. Vendetta plugin format: Distra evaluates this file as one
    // expression with `vendetta` in scope, so the file has to start with "(".
    //
    // How it works: Discord builds a profile's badge list in one hook (user_profile/hooks/useBadges.tsx).
    // While the plugin runs, the list for YOUR profile gets the chosen badges added at the end. It is
    // always a copy, so Discord's own data is never changed. Discord draws the images itself from
    // its own badge icon ids, the same way it draws real badges.

    var metro = vendetta.metro;
    var patcher = vendetta.patcher;
    var store = vendetta.plugin.storage;

    /**
     * Added badges get their own ids. Discord reacts to some real ids (Nitro pages, quest tracking)
     * and uses them in its badge editor. It skips ids it does not know, so these stay display only.
     */
    var PREFIX = "custom-badges-";
    var LABEL = " (custom, only you see it)";

    // [Discord's badge id, name, Discord's icon id]
    var GROUPS = [
        ["Discord", [
            ["staff", "Discord Staff", "5e74e9b61934fc1f67c65515d1f7e60d"],
            ["partner", "Partnered Server Owner", "3f9748e53446a137a052f3454e2de41e"],
            ["certified_moderator", "Moderator Programs Alumni", "fee1624003e2fee35cb398e125dc479b"],
            ["bug_hunter_level_1", "Bug Hunter", "2717692c7dca7289b35297368a940dd0"],
            ["bug_hunter_level_2", "Bug Hunter Level 2 (gold)", "848f79194d4be5ff5f81505cbd0ce1e6"],
            ["verified_developer", "Early Verified Bot Developer", "6df5892e0f35b051f8b61eace34f4967"],
            ["active_developer", "Active Developer", "6bdc42827a38498929a4920da12695d9"],
            ["early_supporter", "Early Supporter", "7060786766c9c840eb3019e725d2b358"]
        ]],
        ["HypeSquad", [
            ["hypesquad", "HypeSquad Events", "bf01d1073931f921909045f3a39fd264"],
            ["hypesquad_house_1", "HypeSquad Bravery", "8a88d63823d8a71cd5e390baa45efa02"],
            ["hypesquad_house_2", "HypeSquad Brilliance", "011940fd013da3f7fb926e4a1cd2e618"],
            ["hypesquad_house_3", "HypeSquad Balance", "3aa41de486fa12454c3761e8e223442e"]
        ]],
        ["Nitro", [
            ["premium", "Nitro", "2ba85e8026a8614b640c2837bcdfe21b"],
            ["premium_tenure_1_month", "Nitro Bronze (1 month)", "4f33c4a9c64ce221936bd256c356f91f"],
            ["premium_tenure_3_month", "Nitro Silver (3 months)", "4514fab914bdbfb4ad2fa23df76121a6"],
            ["premium_tenure_6_month", "Nitro Gold (6 months)", "2895086c18d5531d499862e41d1155a6"],
            ["premium_tenure_12_month", "Nitro Platinum (1 year)", "0334688279c8359120922938dcb1d6f8"],
            ["premium_tenure_24_month", "Nitro Diamond (2 years)", "0d61871f72bb9a33a7ae568c1fb4f20a"],
            ["premium_tenure_36_month", "Nitro Emerald (3 years)", "11e2d339068b55d3a506cff34d3780f3"],
            ["premium_tenure_60_month", "Nitro Ruby (5 years)", "cd5e2cfd9d7f27a8cdcd3e8a8d5dc9f4"],
            ["premium_tenure_72_month", "Nitro Opal (6 years)", "5b154df19c53dce2af92c9b61e6be5e2"]
        ]],
        ["Server Boosting", [
            ["guild_booster_lvl1", "Server Boosting (1 month)", "51040c70d4f20a921ad6674ff86fc95c"],
            ["guild_booster_lvl2", "Server Boosting (2 months)", "0e4080d1d333bc7ad29ef6528b6f2fb7"],
            ["guild_booster_lvl3", "Server Boosting (3 months)", "72bed924410c304dbe3d00a6e593ff59"],
            ["guild_booster_lvl4", "Server Boosting (6 months)", "df199d2050d3ed4ebf84d64ae83989f8"],
            ["guild_booster_lvl5", "Server Boosting (9 months)", "996b3e870e8a22ce519b3a50e6bdd52f"],
            ["guild_booster_lvl6", "Server Boosting (1 year)", "991c9f39ee33d7537d9f408c3e53141e"],
            ["guild_booster_lvl7", "Server Boosting (15 months)", "cb3ae83c15e970e8f3d410bc62cb8b99"],
            ["guild_booster_lvl8", "Server Boosting (18 months)", "7142225d31238f6387d9f09efaa02759"],
            ["guild_booster_lvl9", "Server Boosting (2 years)", "ec92202290b48d0879b7413d2dde3bab"]
        ]],
        ["More", [
            ["legacy_username", "Legacy Username", "6de6d34650760ba5551a79732e98ed60"],
            ["quest_completed", "Completed a Quest", "7d9ae358c8c5e118768335dbe68b4fb8"],
            ["orb_profile_badge", "Orbs Apprentice", "83d8a1eb09a8d64e59233eec5d4d5c2d"]
        ]]
    ].map(function (group) {
        return {
            title: group[0],
            badges: group[1].map(function (badge) { return { id: badge[0], name: badge[1], icon: badge[2] }; })
        };
    });
    var BADGES = GROUPS.reduce(function (all, group) { return all.concat(group.badges); }, []);

    var unpatches = [];
    var active = false;
    var userStore = null;
    /** What could not be set up, shown on the settings page. */
    var problems = [];
    /** Discord's list -> the list with badges added, so an unchanged profile keeps the same list. */
    var built = new WeakMap();

    function log(message, error) {
        try {
            vendetta.logger.warn("[Custom Badges] " + message, error === undefined ? "" : error);
        } catch (e) { /* logging must never break anything */ }
    }

    function lookup(label, find) {
        try {
            var found = find();
            if (found != null) return found;
        } catch (e) {
            log("Lookup failed: " + label, e);
        }
        return null;
    }

    function currentUser() {
        try {
            if (!userStore) userStore = metro.findByStoreName("UserStore");
            return userStore ? userStore.getCurrentUser() || null : null;
        } catch (e) {
            return null; // not logged in yet
        }
    }

    // ------------------------------------------------------------------
    // Choices

    function isOn(id) {
        var chosen = store.badges;
        return !!chosen && typeof chosen === "object" && chosen[id] === true;
    }

    function chosenBadges() {
        return BADGES.filter(function (badge) { return isOn(badge.id); });
    }

    function setBadge(id, value) {
        var next = {};
        BADGES.forEach(function (badge) {
            if (badge.id === id ? value : isOn(badge.id)) next[badge.id] = true;
        });
        store.badges = next;
    }

    // ------------------------------------------------------------------
    // The badge list

    /** Discord has a few spellings of the same badge id. */
    function plainId(id) {
        return String(id).toLowerCase().replace(/_v\d+$/, "").replace(/^staff_(hidden|personal)$/, "staff");
    }

    /** True when `list` already has this badge. Plain Nitro counts as there when any Nitro badge is. */
    function has(list, badge) {
        return list.some(function (existing) {
            if (!existing) return false;
            var id = plainId(existing.id);
            return id === badge.id || existing.icon === badge.icon || existing.id === PREFIX + badge.id
                || (badge.id === "premium" && id.indexOf("premium_tenure_") === 0);
        });
    }

    /** Discord's list plus the chosen badges, or undefined to keep Discord's list as it is. */
    function withCustomBadges(profile, badges) {
        if (!active || !profile || profile.userId == null || !Array.isArray(badges)) return undefined;
        var me = currentUser();
        if (!me || me.id == null || String(me.id) !== String(profile.userId)) return undefined;
        var chosen = chosenBadges();
        if (!chosen.length) return undefined;

        var key = chosen.map(function (badge) { return badge.id; }).join();
        var known = built.get(badges);
        if (known && known.key === key && known.length === badges.length) return known.list;

        var added = chosen.filter(function (badge) { return !has(badges, badge); }).map(function (badge) {
            return { id: PREFIX + badge.id, description: badge.name + LABEL, icon: badge.icon };
        });
        if (!added.length) return undefined;
        var list = badges.concat(added);
        built.set(badges, { key: key, length: badges.length, list: list });
        return list;
    }

    // ------------------------------------------------------------------
    // Patches

    function canPatch(parent, method) {
        if (parent == null || typeof parent[method] !== "function") return false;
        var own = Object.getOwnPropertyDescriptor(parent, method);
        return !own || !!own.writable || !!own.set;
    }

    function findBadgeModule() {
        return lookup("useBadges", function () { return metro.findByName("useBadges", false); })
            || lookup("useBadges file", function () { return globalThis.distra.metro.findByFilePath("modules/user_profile/hooks/useBadges.tsx"); });
    }

    function applyPatches() {
        if (!lookup("UserStore", function () { return metro.findByStoreName("UserStore"); })) {
            problems.push("Discord's account data was not found, so the plugin can't tell which profile is yours. No badges are added.");
            return;
        }
        var badgeModule = findBadgeModule();
        if (!badgeModule || typeof badgeModule.default !== "function") {
            problems.push("Discord's profile badge list was not found, so no badges are added. A Discord update may have moved it.");
            return;
        }
        if (!canPatch(badgeModule, "default")) {
            problems.push("Discord's profile badge list could not be changed, so no badges are added.");
            return;
        }
        try {
            unpatches.push(patcher.after("default", badgeModule, function (args, badges) {
                try {
                    return withCustomBadges(args[0], badges);
                } catch (e) {
                    log("Could not add badges", e);
                    return undefined; // Discord's own list
                }
            }));
        } catch (e) {
            log("Could not patch useBadges", e);
            problems.push("Discord's profile badge list could not be changed, so no badges are added.");
        }
    }

    function removePatches() {
        unpatches.splice(0).reverse().forEach(function (unpatch) {
            try {
                if (typeof unpatch === "function") unpatch();
            } catch (e) {
                log("Could not remove a patch", e);
            }
        });
    }

    /** Asks the screens that are open to read the profile again. Local only. */
    function refresh() {
        if (!currentUser()) return;
        ["UserStore", "UserProfileStore"].forEach(function (name) {
            try {
                var found = metro.findByStoreName(name);
                if (found && typeof found.emitChange === "function") found.emitChange();
            } catch (e) {
                log("Could not refresh " + name, e);
            }
        });
    }

    function start() {
        active = false;
        removePatches();
        problems = [];
        built = new WeakMap();
        userStore = null;
        if (!store.badges || typeof store.badges !== "object" || Array.isArray(store.badges)) store.badges = {};
        applyPatches();
        active = true;
        problems.forEach(function (problem) { log(problem); });
        if (chosenBadges().length) refresh();
    }

    // ------------------------------------------------------------------
    // Settings page

    function toast(message) {
        try {
            vendetta.ui.toasts.showToast(message);
        } catch (e) { /* the page itself shows the result */ }
    }

    function reloadDiscord() {
        try {
            globalThis.distra.reload();
        } catch (e) {
            toast("Close and reopen Discord instead");
        }
    }

    /** Your real badges, from the profile Discord has already loaded. Never asks for it. */
    function realBadges() {
        try {
            var me = currentUser();
            var profile = me && metro.findByStoreName("UserProfileStore").getUserProfile(me.id);
            return profile && Array.isArray(profile.badges) ? profile.badges : [];
        } catch (e) {
            return [];
        }
    }

    function h() {
        var React = metro.common.React;
        return React.createElement.apply(React, arguments);
    }

    function palette() {
        var light = false;
        try {
            light = metro.findByStoreName("ThemeStore").theme === "light";
        } catch (e) { /* dark is the default */ }
        return light ? { text: "#1e1f22", faint: "#6d6f78" } : { text: "#f2f3f5", faint: "#80848e" };
    }

    function Settings() {
        var React = metro.common.React;
        var RN = metro.common.ReactNative;
        var redraw = React.useReducer(function (n) { return n + 1; }, 0)[1];
        var colors = palette();
        var ui = lookup("settings components", function () { return metro.findByProps("TableRow", "TableRowGroup", "Stack"); });
        var switches = lookup("switch row", function () { return metro.findByProps("TableSwitchRow"); });

        function label(key, text) {
            return h(RN.Text, { key: key, style: { color: colors.text, fontSize: 16, fontWeight: "600" } }, text);
        }
        function hint(key, text) {
            return h(RN.Text, { key: key, style: { color: colors.faint, fontSize: 13, lineHeight: 18 } }, text);
        }
        function row(key, title, subLabel, onPress) {
            if (ui) return h(ui.TableRow, { key: key, label: title, subLabel: subLabel || undefined, onPress: onPress });
            return h(RN.TouchableOpacity, { key: key, onPress: onPress, style: { paddingVertical: 12 } }, label("label", title), subLabel ? hint("hint", subLabel) : null);
        }
        function group(key, title, rows) {
            if (ui) return h.apply(null, [ui.TableRowGroup, { key: key, title: title }].concat(rows));
            return h.apply(null, [RN.View, { key: key }, title ? label("title", title) : null].concat(rows));
        }
        function toggle(key, title, subLabel, value, onChange) {
            var Switch = switches && switches.TableSwitchRow;
            if (ui && Switch) return h(Switch, { key: key, label: title, subLabel: subLabel || undefined, value: value, onValueChange: onChange });
            return row(key, title + ": " + (value ? "On" : "Off"), subLabel, function () { onChange(!value); });
        }

        function onClear() {
            store.badges = {};
            refresh();
            redraw();
            toast("All custom badges are off");
        }
        function onRetry() {
            start();
            redraw();
            toast(problems.length ? "Still not working" : "Working again");
        }

        var real = realBadges();
        var count = chosenBadges().length;
        var status = problems.map(function (problem, at) { return row("p" + at, "Problem", problem); });
        if (problems.length) status.push(row("retry", "Try again", "Looks for Discord's badge list again", onRetry));

        return h(RN.ScrollView, { style: { flex: 1 }, contentContainerStyle: { padding: 16, paddingBottom: 64, gap: 24 } },
            status.length ? group("status", "Not working", status) : null,
            hint("intro", "Turn on the badges you want to see on your own profile. Only you see them, on this device. They are not real badges and give no perks."),
            group("actions", undefined, [
                row("clear", "Clear all", count ? count + (count === 1 ? " badge is on" : " badges are on") : "No badges are on", onClear),
                row("reload", "Reload Discord", "If your profile still shows the old badges", reloadDiscord)
            ]),
            GROUPS.map(function (section) {
                return group(section.title, section.title, section.badges.map(function (badge) {
                    return toggle(badge.id, badge.name, has(real, badge) ? "You already have this one, so it is not added twice" : null, isOn(badge.id), function (value) {
                        setBadge(badge.id, value === true);
                        refresh();
                        redraw();
                    });
                }));
            }),
            hint("note", "Discord shows six badges and folds the rest into a +N. Your real badges come first. Close and reopen your profile to see a change.")
        );
    }

    // ------------------------------------------------------------------

    function onUnload() {
        active = false;
        removePatches();
        refresh();
        built = new WeakMap();
        userStore = null;
    }

    return { onLoad: start, onUnload: onUnload, settings: Settings };
})()
