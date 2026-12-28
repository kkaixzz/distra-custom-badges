// Run with: node tests/test.js
// Simulated checks. The mocks copy the behaviour of Distra's loader and Discord's badge hook; no real Discord is involved.
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "index.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
let count = 0;
const test = (name, fn) => { fn(); count++; console.log("ok   " + name); };

const LABEL = " (custom, only you see it)";
const STAFF = { id: "staff", description: "Discord Staff", icon: "5e74e9b61934fc1f67c65515d1f7e60d" };
const GOLD = { id: "premium_tenure_6_month_v2", description: "Subscriber since 1/1/26", icon: "2895086c18d5531d499862e41d1155a6" };

function world(options = {}) {
    const live = new Set();
    const patcher = {
        after: (method, parent, cb) => {
            if (options.patchThrows) throw new Error("patch failed");
            const original = parent[method];
            const patched = function (...args) {
                const ret = original.apply(this, args);
                const next = cb.call(this, args, ret);
                return next === undefined ? ret : next;
            };
            parent[method] = patched;
            live.add(patched);
            return () => { if (live.delete(patched)) parent[method] = original; };
        }
    };
    const real = Object.freeze((options.real || []).map(b => Object.freeze({ ...b })));
    const theirs = Object.freeze([Object.freeze({ id: "hypesquad_house_1", description: "HypeSquad Bravery", icon: "x" })]);
    const lists = { 1: real, 2: theirs };
    const emitted = [], calls = [], toasts = [];
    const state = { user: options.loggedOut ? undefined : Object.freeze({ id: "1", username: "me" }) };
    const stores = {
        UserStore: { getCurrentUser: () => state.user, emitChange: () => emitted.push("UserStore") },
        UserProfileStore: { getUserProfile: id => ({ userId: id, badges: lists[id] }), emitChange: () => emitted.push("UserProfileStore") },
        ThemeStore: { theme: "dark" }
    };
    // Same shape as Discord's hook: (displayProfile) => badges
    const original = function useBadges(profile) { return profile == null ? [] : profile.getBadges(); };
    const badgeModule = { default: original, QUEST_COMPLETED_BADGE: "quest_completed" };
    if (options.readOnly) Object.defineProperty(badgeModule, "default", { get: () => original, enumerable: true });
    const profile = id => ({ userId: id, getBadges: () => lists[id] });

    const hooks = [];
    let at = 0;
    const React = {
        createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }),
        useReducer: (r, init) => { const i = at++; if (!(i in hooks)) hooks[i] = init; return [hooks[i], () => { hooks[i] = r(hooks[i]); }]; }
    };
    const ReactNative = { Text: "Text", ScrollView: "ScrollView", View: "View", TouchableOpacity: "TouchableOpacity" };
    const design = { TableRow: "TableRow", TableRowGroup: "TableRowGroup", Stack: "Stack", TableSwitchRow: "TableSwitchRow" };

    globalThis.fetch = () => { throw new Error("network used"); };
    globalThis.distra = { metro: { findByFilePath: p => (options.onlyByPath && p === "modules/user_profile/hooks/useBadges.tsx" ? badgeModule : undefined) }, reload: () => calls.push("reload") };
    const missing = { hook: !!options.noHook || !!options.onlyByPath };
    const storage = options.storage || {};
    const vendetta = {
        patcher, plugin: { storage }, logger: { warn() { } }, ui: { toasts: { showToast: t => toasts.push(t) } },
        metro: {
            findByName: (name, exp) => {
                if (options.lookupThrows) throw new Error("lookup failed");
                return name === "useBadges" && exp === false && !missing.hook ? badgeModule : undefined;
            },
            findByProps: (...p) => (!options.noDesign && p.every(k => k in design) ? design : undefined),
            findByStoreName: n => (options.noStores ? undefined : stores[n]),
            common: { React, ReactNative }
        }
    };
    // The same evaluation Distra's Vendetta loader does.
    const start = () => { const plugin = (0, eval)(`vendetta=>{return ${code}}\n//# sourceURL=test`)(vendetta); plugin.onLoad(); return plugin; };
    const page = plugin => {
        at = 0;
        const all = [];
        (function walk(n) { if (n && typeof n === "object") { all.push(n); n.children.forEach(walk); } })(plugin.settings());
        return {
            all,
            switches: all.filter(n => n.type === "TableSwitchRow"),
            flip: (l, v) => all.find(n => n.type === "TableSwitchRow" && n.props.label === l).props.onValueChange(v),
            press: l => all.find(n => n.props.label === l && n.props.onPress).props.onPress(),
            problems: all.filter(n => n.props.label === "Problem").map(n => n.props.subLabel)
        };
    };
    const draw = id => badgeModule.default(id === null ? null : profile(id));
    const ids = id => draw(id).map(b => b.id);
    return { live, real, theirs, badgeModule, original, storage, start, page, draw, ids, emitted, calls, toasts, missing, state };
}

test("manifest is valid and its hash matches index.js", () => {
    assert.strictEqual(manifest.name, "Custom Badges");
    assert.strictEqual(manifest.main, "index.js");
    assert.ok(manifest.version && manifest.description && manifest.authors.length);
    assert.strictEqual(manifest.hash, crypto.createHash("sha256").update(code).digest("hex"));
    assert.ok(code.startsWith("("), "must start with an expression");
});
test("no network, token, account or message calls in the code", () => {
    assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|https?:\/\/|getToken|\btoken\b|\.patch\(|\.post\(|\.put\(|\bHTTP\b|dispatch|\bbio\b/i.test(code));
});
test("load with nothing chosen changes nothing", () => {
    const w = world({ real: [STAFF] }); w.start();
    assert.strictEqual(w.live.size, 1);
    assert.strictEqual(w.draw("1"), w.real, "the very same list");
});
test("every toggle turns its own badge on and off", () => {
    const w = world(); const p = w.start();
    const names = w.page(p).switches.map(s => s.props.label);
    assert.strictEqual(names.length, 33);
    assert.strictEqual(new Set(names).size, 33);
    for (const name of names) {
        w.page(p).flip(name, true);
        const list = w.draw("1");
        assert.deepStrictEqual(list.map(b => b.description), [name + LABEL]);
        assert.ok(/^custom-badges-[a-z0-9_]+$/.test(list[0].id));
        assert.ok(/^[0-9a-f]{32}$/.test(list[0].icon));
        assert.strictEqual(w.page(p).switches.find(s => s.props.label === name).props.value, true);
        w.page(p).flip(name, false);
        assert.strictEqual(w.draw("1").length, 0);
    }
});
test("all the requested badges are there", () => {
    const w = world(); const text = w.page(w.start()).switches.map(s => s.props.label).join("\n");
    for (const name of ["Nitro", "Server Boosting", "Bug Hunter", "Bug Hunter Level 2", "HypeSquad Events", "HypeSquad Bravery", "HypeSquad Brilliance", "HypeSquad Balance",
        "Early Supporter", "Active Developer", "Early Verified Bot Developer", "Moderator Programs Alumni", "Partnered Server Owner", "Discord Staff"]) assert.ok(text.includes(name), name);
});
test("choices are kept after a restart", () => {
    const first = world(); const p = first.start();
    first.page(p).flip("Nitro", true); first.page(p).flip("Early Supporter", true);
    const second = world({ storage: JSON.parse(JSON.stringify(first.storage)) }); const q = second.start();
    assert.deepStrictEqual(second.ids("1"), ["custom-badges-early_supporter", "custom-badges-premium"]);
    assert.strictEqual(second.page(q).switches.filter(s => s.props.value).length, 2);
});
test("broken saved data is ignored", () => {
    for (const badges of [null, 5, "x", ["premium"], { nope: true, premium: "yes" }]) {
        const w = world({ storage: { badges } }); w.page(w.start());
        assert.strictEqual(w.draw("1"), w.real);
    }
});
test("only your own profile changes", () => {
    const w = world({ storage: { badges: { staff: true, premium: true } } }); w.start();
    assert.strictEqual(w.ids("1").length, 2);
    assert.strictEqual(w.draw("2"), w.theirs);
    assert.deepStrictEqual(w.draw(null), []);
});
test("logged out shows nothing, and another account is its own profile", () => {
    const w = world({ loggedOut: true, storage: { badges: { staff: true } } }); w.page(w.start());
    assert.strictEqual(w.draw("1"), w.real);
    w.state.user = { id: "2" };
    assert.strictEqual(w.draw("1"), w.real);
    assert.strictEqual(w.ids("2").length, 2);
});
test("real badges stay first, unchanged and are never doubled", () => {
    const w = world({ real: [STAFF, GOLD], storage: { badges: { staff: true, premium: true, premium_tenure_6_month: true, partner: true } } });
    const p = w.start();
    assert.deepStrictEqual(w.ids("1"), ["staff", "premium_tenure_6_month_v2", "custom-badges-partner"]);
    assert.strictEqual(w.draw("1")[0], w.real[0]);
    assert.strictEqual(w.real.length, 2);
    const doubled = w.page(p).switches.filter(s => /already have/.test(s.props.subLabel || "")).map(s => s.props.label);
    assert.deepStrictEqual(doubled, ["Discord Staff", "Nitro", "Nitro Gold (6 months)"]);
});
test("other spellings and the same icon count as the same badge", () => {
    for (const real of [{ id: "staff_hidden", icon: "x" }, { id: "distra-fake-badge-a", icon: STAFF.icon }]) {
        const w = world({ real: [real], storage: { badges: { staff: true } } }); w.start();
        assert.strictEqual(w.draw("1"), w.real);
    }
});
test("drawing again gives the same list and never piles up", () => {
    const w = world({ real: [STAFF], storage: { badges: { partner: true } } }); w.start();
    const list = w.draw("1");
    assert.strictEqual(w.draw("1"), list);
    assert.strictEqual(list.length, 2);
});
test("Clear all turns everything off", () => {
    const w = world({ real: [STAFF], storage: { badges: { partner: true, hypesquad: true } } }); const p = w.start();
    assert.strictEqual(w.ids("1").length, 3);
    w.page(p).press("Clear all");
    assert.strictEqual(w.draw("1"), w.real);
    assert.deepStrictEqual(w.storage.badges, {});
    assert.ok(w.page(p).switches.every(s => s.props.value === false));
});
test("unload removes every patch, and it can start again", () => {
    const w = world({ real: [STAFF], storage: { badges: { partner: true } } }); const p = w.start();
    assert.notStrictEqual(w.badgeModule.default, w.original);
    p.onUnload();
    assert.strictEqual(w.live.size, 0);
    assert.strictEqual(w.badgeModule.default, w.original);
    assert.strictEqual(w.draw("1"), w.real);
    p.onLoad(); p.onLoad();
    assert.strictEqual(w.live.size, 1);
    assert.strictEqual(w.ids("1").length, 2);
    p.onUnload();
    assert.strictEqual(w.badgeModule.default, w.original);
});
test("missing or locked Discord modules: no crash and a clear message", () => {
    for (const options of [{ noHook: true }, { noStores: true }, { lookupThrows: true }, { readOnly: true }, { patchThrows: true }]) {
        const w = world({ ...options, storage: { badges: { staff: true } } });
        const p = w.start();
        assert.strictEqual(w.page(p).problems.length, 1, JSON.stringify(options));
        assert.ok(/no badges are added/i.test(w.page(p).problems[0]));
        assert.strictEqual(w.draw("1"), w.real);
        p.onUnload();
        assert.strictEqual(w.live.size, 0);
    }
});
test("Try again works once the module is there", () => {
    const w = world({ noHook: true, storage: { badges: { staff: true } } }); const p = w.start();
    w.missing.hook = false;
    w.page(p).press("Try again");
    assert.deepStrictEqual(w.page(p).problems, []);
    assert.strictEqual(w.ids("1").length, 1);
});
test("the hook is also found by its file", () => {
    const w = world({ onlyByPath: true, storage: { badges: { staff: true } } }); w.start();
    assert.strictEqual(w.ids("1").length, 1);
});
test("settings work without Discord's own components", () => {
    const w = world({ noDesign: true }); const p = w.start();
    w.page(p).all.find(n => n.type === "TouchableOpacity" && n.children[0].children[0] === "Nitro: Off").props.onPress();
    assert.deepStrictEqual(w.ids("1"), ["custom-badges-premium"]);
});
test("an odd badge list is left alone", () => {
    const w = world({ real: [], storage: { badges: { staff: true } } }); w.start();
    assert.strictEqual(w.badgeModule.default({ userId: "1", getBadges: () => undefined }), undefined);
    assert.strictEqual(w.badgeModule.default({ userId: "1", getBadges: () => [null] }).length, 2);
});
test("Reload Discord calls Distra", () => {
    const w = world(); w.page(w.start()).press("Reload Discord");
    assert.deepStrictEqual(w.calls, ["reload"]);
});
console.log(`\n${count} checks passed`);
