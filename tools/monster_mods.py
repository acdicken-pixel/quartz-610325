"""A 5etools "_copy" monster's own changes: its "_templates" (data/bestiary/template.json) and "_mod" operations.

Package T, M3 (Adam, 8 Dec 2026: "Let's try it"): before this, build_assumptions.py copied a monster's base stat block and skipped
these. Order as in 5etools: the base with the copy's own fields over it, then each template (its _root fields, then its _mod),
then the copy's _mod. An operation this file doesn't know stops the build with its name (no silent skips).

    apply_copy(base, own, templates_by_key)  -> the merged monster
"""
import copy, json, math, re

TAG = re.compile(r"(\{@[^}]*\})")
# The parts of a stat block "*" text renames reach (5etools: the entries of these arrays).
TEXT_PROPS = ["action", "bonus", "reaction", "trait", "legendary", "mythic", "variant", "spellcasting", "legendaryHeader", "mythicHeader", "lairActions", "regionalEffects"]
ABILS = ["str", "dex", "con", "int", "wis", "cha"]
SKILL_ABIL = {"acrobatics": "dex", "animal handling": "wis", "arcana": "int", "athletics": "str", "deception": "cha", "history": "int", "insight": "wis",
              "intimidation": "cha", "investigation": "int", "medicine": "wis", "nature": "int", "perception": "wis", "performance": "cha", "persuasion": "cha",
              "religion": "int", "sleight of hand": "dex", "stealth": "dex", "survival": "wis"}
SIZES = ["F", "D", "T", "S", "M", "L", "H", "G", "C", "V"]
CR_NUM = {"0": 0, "1/8": 0.125, "1/4": 0.25, "1/2": 0.5}


class UnknownMod(Exception):
    pass


def _pb(m):
    cr = m.get("cr")
    cr = cr.get("cr") if isinstance(cr, dict) else cr
    try:
        c = CR_NUM.get(cr, None) if isinstance(cr, str) and cr in CR_NUM else float(cr)
    except (TypeError, ValueError):
        c = 0
    return 2 + max(0, math.floor((max(c, 1) - 1) / 4))


def _js_with(s):
    """A JavaScript replacement string ($1, $&) as Python's."""
    return re.sub(r"\$(\d)", r"\\g<\1>", s.replace("\\", "\\\\")).replace("$&", r"\g<0>")


def _flags(f):
    return re.I if f and "i" in f else 0


def _rename_text(s, rx, rep):
    # Only outside {@tag ...} markup, as 5etools does, so a tag's target isn't broken.
    return "".join(part if TAG.fullmatch(part) else rx.sub(rep, part) for part in TAG.split(s))


def _walk_strings(x, fn):
    if isinstance(x, str):
        return fn(x)
    if isinstance(x, list):
        return [_walk_strings(v, fn) for v in x]
    if isinstance(x, dict):
        return {k: (_walk_strings(v, fn) if k in ("entries", "headerEntries", "footerEntries", "items", "entry") else v) for k, v in x.items()}
    return x


def _name_match(item, name):
    return isinstance(item, dict) and isinstance(item.get("name"), str) and item["name"].lower() == name.lower() if isinstance(name, str) else item == name


def _as_list(x):
    return x if isinstance(x, list) else [x]


def _replace_txt(m, props, md):
    rx = re.compile(md["replace"], _flags(md.get("flags")))
    rep = _js_with(md.get("with", ""))
    for p in props:
        if p in m and m[p] is not None:
            m[p] = _walk_strings(m[p], lambda s: _rename_text(s, rx, rep))


def _spells(m, md, mode):
    sc = m.get("spellcasting")
    if not sc:
        return
    block = sc[0]
    if mode == "addSpells":
        for lvl, v in (md.get("spells") or {}).items():
            tgt = block.setdefault("spells", {}).setdefault(lvl, {"spells": []})
            for k, val in v.items():
                tgt[k] = tgt.get(k, []) + val if k == "spells" else val
        if md.get("will"):
            block["will"] = block.get("will", []) + md["will"]
        for k, v in (md.get("daily") or {}).items():
            block.setdefault("daily", {})[k] = block.get("daily", {}).get(k, []) + v
    elif mode == "replaceSpells":
        def rep(lst, rules):
            out = []
            for s in lst:
                r = next((r for r in rules if r["replace"] == s), None)
                out.extend(_as_list(r["with"]) if r else [s])
            return out
        for lvl, rules in (md.get("spells") or {}).items():
            if lvl in block.get("spells", {}):
                block["spells"][lvl]["spells"] = rep(block["spells"][lvl]["spells"], rules)
        if md.get("will") and block.get("will"):
            block["will"] = rep(block["will"], md["will"])
        for k, rules in (md.get("daily") or {}).items():
            if k in block.get("daily", {}):
                block["daily"][k] = rep(block["daily"][k], rules)
    elif mode == "removeSpells":
        for lvl, lst in (md.get("spells") or {}).items():
            if lvl in block.get("spells", {}):
                block["spells"][lvl]["spells"] = [s for s in block["spells"][lvl]["spells"] if s not in lst]
        if md.get("will") and block.get("will"):
            block["will"] = [s for s in block["will"] if s not in md["will"]]
        for k, lst in (md.get("daily") or {}).items():
            if k in block.get("daily", {}):
                block["daily"][k] = [s for s in block["daily"][k] if s not in lst]


def _scalar_tag(m, tag, n):
    rx = re.compile(r"\{@" + tag + r" (-?\d+)")
    fn = lambda s: rx.sub(lambda g: "{@" + tag + " " + str(int(g.group(1)) + n), s)
    for p in TEXT_PROPS:
        if p in m and m[p] is not None:
            m[p] = _walk_strings(m[p], fn)


def _set_path(m, path, value):
    keys = path.split(".")
    for k in keys[:-1]:
        m = m.setdefault(k, {})
    if value is None:
        m.pop(keys[-1], None)
    else:
        m[keys[-1]] = value


def apply_mod(m, prop, md):
    """One operation (md) on property prop of monster m (in place). prop "*": every text property; "_": the stat block itself."""
    if isinstance(md, str):
        if md == "remove":
            m.pop(prop, None)
            return
        raise UnknownMod(md)
    mode = md.get("mode")
    if mode == "replaceTxt":
        _replace_txt(m, md.get("props") or (TEXT_PROPS if prop == "*" else [prop]), md)
    elif mode in ("appendArr", "prependArr", "insertArr", "appendIfNotExistsArr", "replaceArr", "removeArr", "replaceOrAppendArr"):
        arr = list(m.get(prop) or [])
        items = _as_list(md.get("items", []))
        if mode == "appendArr":
            arr += items
        elif mode == "prependArr":
            arr = items + arr
        elif mode == "insertArr":
            i = md["index"]
            arr = arr[:i] + items + arr[i:]
        elif mode == "appendIfNotExistsArr":
            arr += [x for x in items if x not in arr]
        elif mode in ("replaceArr", "replaceOrAppendArr"):
            r = md["replace"]
            if isinstance(r, dict) and "index" in r:
                idx = r["index"] if r["index"] < len(arr) else None
            elif isinstance(r, dict) and "regex" in r:
                rx = re.compile(r["regex"], _flags(r.get("flags")))
                idx = next((i for i, x in enumerate(arr) if isinstance(x, dict) and rx.search(x.get("name", ""))), None)
            else:
                idx = next((i for i, x in enumerate(arr) if _name_match(x, r)), None)
            if idx is None:
                if mode == "replaceOrAppendArr":
                    arr += items
                else:
                    raise UnknownMod(f"replaceArr: nothing named {r!r} in {prop}")
            else:
                arr = arr[:idx] + items + arr[idx + 1:]
        elif mode == "removeArr":
            if "names" in md:
                names = _as_list(md["names"])
                arr = [x for x in arr if not any(_name_match(x, n) for n in names)]
            else:
                arr = [x for x in arr if x not in items]
        m[prop] = arr
    elif mode in ("replaceSpells", "addSpells", "removeSpells"):
        _spells(m, md, mode)
    elif mode == "addSkills":
        pb = _pb(m)
        sk = dict(m.get("skill") or {})
        for name, mult in md["skills"].items():
            ab = SKILL_ABIL.get(name.lower(), "wis")
            bonus = (m.get(ab, 10) - 10) // 2 + pb * mult
            sk[name] = f"{bonus:+d}"
        m["skill"] = sk
    elif mode == "addSenses":
        senses = list(m.get("senses") or [])
        for s in _as_list(md.get("senses", [])):
            senses.append(f"{s['type']} {s['range']} ft." if isinstance(s, dict) else s)
        m["senses"] = senses
    elif mode == "setProp":
        _set_path(m, md["prop"], md.get("value"))
    elif mode == "scalarAddHit":
        _scalar_tag(m, "hit", md["scalar"])
    elif mode == "scalarAddDc":
        _scalar_tag(m, "dc", md["scalar"])
    elif mode == "scalarAddProp":
        tgt = m.get(prop) if prop not in ("_", "*") else m
        keys = ABILS if md.get("prop") == "*" else _as_list(md["prop"])
        if isinstance(tgt, dict):
            for k in keys:
                if isinstance(tgt.get(k), (int, float)):
                    tgt[k] += md["scalar"]
    elif mode == "scalarMultProp":
        tgt = m.get(prop) if prop not in ("_", "*") else m
        keys = ABILS if md.get("prop") == "*" else _as_list(md["prop"])
        if isinstance(tgt, dict):
            for k in keys:
                if isinstance(tgt.get(k), (int, float)):
                    v = tgt[k] * md["scalar"]
                    tgt[k] = math.floor(v) if md.get("floor") else v
    elif mode == "scalarMultXp":
        pass   # XP isn't read here (budgets come from the CR)
    elif mode == "maxSize":
        cap = SIZES.index(md["max"])
        m["size"] = [s if SIZES.index(s) <= cap else md["max"] for s in _as_list(m.get("size") or [])]
    elif mode == "prefixSuffixStringProp":
        p = md.get("prop", "name")
        if isinstance(m.get(p), str):
            m[p] = md.get("prefix", "") + m[p] + md.get("suffix", "")
    else:
        raise UnknownMod(mode)


def apply_mods(m, mods):
    for prop, ops in (mods or {}).items():
        for md in _as_list(ops):
            apply_mod(m, prop, md)


def apply_template(m, t):
    ap = t.get("apply") or {}
    for k, v in (ap.get("_root") or {}).items():
        m[k] = copy.deepcopy(v)
    apply_mods(m, ap.get("_mod"))


def apply_copy(base, own, templates):
    """base: the resolved base monster; own: the copy's entry; templates: {(name, source) lowercased: template}."""
    cp = own["_copy"]
    m = copy.deepcopy(base)
    m.pop("reprintedAs", None)   # the base's reprint marker must not leak onto the copy
    m.update({k: copy.deepcopy(v) for k, v in own.items() if k != "_copy"})
    for t in cp.get("_templates") or []:
        tt = templates.get((t["name"].lower(), t["source"].lower()))
        if tt is None:
            raise UnknownMod(f"template {t['name']} ({t['source']})")
        apply_template(m, tt)
    apply_mods(m, cp.get("_mod"))
    return m
