"""Split one big script (a single (function () { ... })(); ) into several files that load as one engine.

Used once for each engine on 15 Nov 2026 (Adam: plain script files sharing one namespace); kept so the cut can be
redone or checked. No JavaScript parser is needed: a small tokenizer finds the declarations at the top level of the
function, and which names each part uses.

    python dpr/tools/split_engine.py list  <file.js>                  every top-level declaration, with its line
    python dpr/tools/split_engine.py split <file.js> <plan.json>      write the parts

plan.json: { "namespace": "window.SIM._fight", "header": "...", "parts": [{ "file": "sim/fight/core.js", "from": 20,
"title": "..." }, ...], "index": "sim/fight/index.js", "indexFrom": 3900 }. A part runs from its "from" line to the line
before the next part's; the index part (the last lines, which hand the engine to the page) runs after every part's
names are bound.

How the parts share names. Each part is its own (function () { ... })(). At its end it puts every name it declares
at its top level on the namespace object. At its start it takes the names it uses from other parts:
  * from an EARLIER part: const { a, b } = E;            (already there when this part loads)
  * from a LATER part:    let c, d; E.link.push(() => { ({ c, d } = E); });   (bound by the index part, once all have loaded)
A name from a later part may only be a function (it can't be used while the part loads, only called later); the tool
stops if a later part's plain value is needed, so the order is fixed instead. A top-level `let` that's assigned again
can't be shared this way at all (the copy would go stale); the tool stops and names it.
"""
import io, json, os, re, sys

KEYWORDS_BEFORE_REGEX = {"return", "typeof", "case", "in", "of", "delete", "void", "new", "throw", "do", "else", "yield", "await", "instanceof"}


def tokens(src):
    """[(kind, text, pos)]: kind is id, num, str, tpl, re, punct, comment. Template literals are one token (their ${} parts are scanned apart, see uses)."""
    out, i, n = [], 0, len(src)
    last = None   # last significant token (kind, text)
    while i < n:
        c = src[i]
        if c in " \t\r\n":
            i += 1; continue
        if src.startswith("//", i):
            j = src.find("\n", i); j = n if j < 0 else j
            out.append(("comment", src[i:j], i)); i = j; continue
        if src.startswith("/*", i):
            j = src.index("*/", i) + 2
            out.append(("comment", src[i:j], i)); i = j; continue
        if c in "\"'":
            j = i + 1
            while src[j] != c:
                j += 2 if src[j] == "\\" else 1
            out.append(("str", src[i:j + 1], i)); last = ("str", ""); i = j + 1; continue
        if c == "`":
            j, depth = i + 1, 0
            while True:
                ch = src[j]
                if ch == "\\": j += 2; continue
                if depth == 0 and ch == "`": break
                if depth == 0 and src.startswith("${", j): depth = 1; j += 2; continue
                if depth > 0:
                    if ch == "{": depth += 1
                    elif ch == "}": depth -= 1
                    elif ch in "\"'":
                        k = j + 1
                        while src[k] != ch: k += 2 if src[k] == "\\" else 1
                        j = k
                    elif ch == "`":   # a nested template
                        k, d2 = j + 1, 0
                        while True:
                            c2 = src[k]
                            if c2 == "\\": k += 2; continue
                            if d2 == 0 and c2 == "`": break
                            if d2 == 0 and src.startswith("${", k): d2 = 1; k += 2; continue
                            if d2 > 0:
                                if c2 == "{": d2 += 1
                                elif c2 == "}": d2 -= 1
                                elif c2 == "`":   # a third level: skip to its end plainly
                                    k = src.index("`", k + 1)
                            k += 1
                        j = k
                j += 1
            out.append(("tpl", src[i:j + 1], i)); last = ("tpl", ""); i = j + 1; continue
        if c == "/":
            regex = last is None or (last[0] == "punct" and last[1] not in (")", "]", "}")) or (last[0] == "id" and last[1] in KEYWORDS_BEFORE_REGEX)
            if regex:
                j, cls = i + 1, False
                while True:
                    ch = src[j]
                    if ch == "\\": j += 2; continue
                    if ch == "[": cls = True
                    elif ch == "]": cls = False
                    elif ch == "/" and not cls: break
                    j += 1
                j += 1
                while j < n and (src[j].isalnum()): j += 1
                out.append(("re", src[i:j], i)); last = ("re", ""); i = j; continue
        m = re.compile(r"[A-Za-z_$][\w$]*").match(src, i)
        if m:
            out.append(("id", m.group(), i)); last = ("id", m.group()); i = m.end(); continue
        m = re.compile(r"\d[\w.]*").match(src, i)
        if m:
            out.append(("num", m.group(), i)); last = ("num", ""); i = m.end(); continue
        three = src[i:i + 3]
        p = three if three in ("...", "===", "!==", "**=", "<<=", ">>=", ">>>") else src[i:i + 2] if src[i:i + 2] in ("=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "++", "--", "+=", "-=", "*=", "/=", "%=", "**", "<<", ">>", "|=", "&=", "^=") else c
        out.append(("punct", p, i)); last = ("punct", p); i += len(p)
    return out


def analyse(src):
    """The script's top level: ({ name: { line, kind: 'function'|'value', let: bool } }, body_start, body_end, toks).
    body_start/end are character positions just inside the wrapping function's braces."""
    toks = [t for t in tokens(src) if t[0] != "comment"]
    line_of = lambda pos: src.count("\n", 0, pos) + 1
    # the wrapping function: the first "{" after "(function ()" and its matching "}"
    k0 = next(i for i, t in enumerate(toks) if t[1] == "function")
    open_i = next(i for i in range(k0, len(toks)) if toks[i][1] == "{")
    depth, close_i = 0, None
    for i in range(open_i, len(toks)):
        if toks[i][0] == "punct" and toks[i][1] in "({[": depth += 1
        elif toks[i][0] == "punct" and toks[i][1] in ")}]":
            depth -= 1
            if depth == 0: close_i = i; break
    decls, i, depth, start = {}, open_i + 1, 0, True
    while i < close_i:
        kind, text, pos = toks[i]
        if kind == "punct" and text in "({[": depth += 1
        elif kind == "punct" and text in ")}]":
            depth -= 1
            if depth == 0 and text == "}":
                start = True; i += 1; continue
        if depth == 0 and start and kind == "id":
            if text == "async" and toks[i + 1][1] == "function": i += 1; kind, text, pos = toks[i]
            if text == "function":
                name = toks[i + 1][1] if toks[i + 1][1] != "*" else toks[i + 2][1]
                decls[name] = {"line": line_of(pos), "kind": "function", "let": False}
            elif text in ("const", "let", "var"):
                is_let = text != "const"
                j = i + 1
                while True:   # one declarator at a time
                    names = []
                    if toks[j][1] in ("{", "["):   # a destructuring pattern: the names it binds
                        d, k = 0, j
                        while True:
                            tk = toks[k]
                            if tk[1] in ("{", "["): d += 1
                            elif tk[1] in ("}", "]"):
                                d -= 1
                                if d == 0: break
                            elif tk[0] == "id" and toks[k + 1][1] != ":": names.append(tk[1])
                            k += 1
                        j = k + 1
                    else:
                        names.append(toks[j][1]); j += 1
                    callable_ = False
                    if toks[j][1] == "=":
                        a, b = toks[j + 1], toks[j + 2]
                        # an arrow function or function expression: x => , (..) => , async, function
                        if a[1] in ("function", "async") or (a[0] == "id" and b[1] == "=>"): callable_ = True
                        elif a[1] == "(":
                            d, k = 0, j + 1
                            while True:
                                if toks[k][1] in "({[": d += 1
                                elif toks[k][1] in ")}]":
                                    d -= 1
                                    if d == 0: break
                                k += 1
                            callable_ = toks[k + 1][1] == "=>"
                        d, k = 0, j + 1   # to the end of the initializer
                        while True:
                            tk = toks[k]
                            if tk[0] == "punct" and tk[1] in "({[": d += 1
                            elif tk[0] == "punct" and tk[1] in ")}]": d -= 1
                            elif d == 0 and tk[1] in (",", ";"): break
                            k += 1
                        j = k
                    for nm in names:
                        decls[nm] = {"line": line_of(pos), "kind": "function" if callable_ and len(names) == 1 else "value", "let": is_let}
                    if toks[j][1] == ",": j += 1; continue
                    break
                i = j   # at the ";"
                kind, text, pos = toks[i]
        start = depth == 0 and kind == "punct" and text in (";",)
        i += 1
    return decls, toks[open_i][2] + 1, toks[close_i][2], toks


def uses(src):
    """Identifiers used as names in a piece of source: not after a dot, template ${} parts included."""
    out = set()
    toks = tokens(src)
    for i, (kind, text, pos) in enumerate(toks):
        if kind == "id" and not (i and toks[i - 1][0] == "punct" and toks[i - 1][1] in (".", "?.")):
            out.add(text)
        elif kind == "tpl":
            for part in template_parts(text):
                out |= uses(part)
    return out


def template_parts(tpl):
    """The source inside each ${ } of a template literal (top level of the template only; uses() recurses)."""
    out, i, n = [], 1, len(tpl) - 1
    while i < n:
        if tpl[i] == "\\": i += 2; continue
        if tpl.startswith("${", i):
            d, j = 1, i + 2
            while d:
                ch = tpl[j]
                if ch == "\\": j += 2; continue
                if ch in "\"'":
                    k = j + 1
                    while tpl[k] != ch: k += 2 if tpl[k] == "\\" else 1
                    j = k
                elif ch == "`":
                    k = j + 1
                    dd = 0
                    while True:
                        c2 = tpl[k]
                        if c2 == "\\": k += 2; continue
                        if dd == 0 and c2 == "`": break
                        if tpl.startswith("${", k): dd += 1; k += 2; continue
                        if dd and c2 == "{": dd += 1
                        elif dd and c2 == "}": dd -= 1
                        k += 1
                    j = k
                elif ch == "{": d += 1
                elif ch == "}": d -= 1
                j += 1
            out.append(tpl[i + 2:j - 1]); i = j; continue
        i += 1
    return out


def assigned(src, name):
    """Whether a name is assigned again somewhere (name = ..., name += ..., name++), not counting its declaration."""
    return bool(re.search(r"(?<![\w$.])%s\s*(=(?!=)|\+=|-=|\*=|/=|\+\+|--)" % re.escape(name), re.sub(r"\b(let|const|var)\s+%s\b[^;]*?=" % re.escape(name), "", src)))


def main():
    try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception: pass
    if len(sys.argv) < 3:
        print(__doc__); return 2
    path = sys.argv[2]
    raw = io.open(path, encoding="utf8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    src = raw.replace("\r\n", "\n")
    decls, body_start, body_end, _ = analyse(src)
    lines = src.split("\n")
    if sys.argv[1] == "list":
        for name, d in sorted(decls.items(), key=lambda x: x[1]["line"]):
            print(f"{d['line']:5d}  {'let ' if d['let'] else ''}{d['kind']:8s} {name}")
        print(f"{len(decls)} top-level names; body lines {src.count(chr(10), 0, body_start) + 1}-{src.count(chr(10), 0, body_end) + 1}")
        return 0

    plan = json.load(io.open(sys.argv[3], encoding="utf8"))
    root = os.path.dirname(os.path.abspath(sys.argv[3])) if plan.get("root") is None else plan["root"]
    parts = plan["parts"]
    first_line, last_line = src.count("\n", 0, body_start) + 2, src.count("\n", 0, body_end)   # the body's own lines (1-based), without the wrapper's
    bounds = [p["from"] for p in parts] + [plan["indexFrom"], last_line + 1]
    assert bounds[0] == first_line, f"the first part must start at line {first_line}"
    chunks = ["\n".join(lines[bounds[i] - 1:bounds[i + 1] - 1]) for i in range(len(bounds) - 1)]
    chunks[0] = re.sub(r'^\s*"use strict";\n', "", chunks[0])   # every part gets its own
    preamble = "\n".join(lines[:first_line - 2]).rstrip("\n")    # the file's opening comment goes with the first part
    # each cut must fall between top-level statements: every chunk has balanced brackets
    for i, ch in enumerate(chunks):
        d = 0
        for kind, text, _ in tokens(ch):
            if kind == "punct" and text in "({[": d += 1
            elif kind == "punct" and text in ")}]": d -= 1
        assert d == 0, f"the cut before line {bounds[i + 1]} (or {bounds[i]}) falls inside a statement"
    owner = {}
    for name, d in decls.items():
        owner[name] = max(i for i in range(len(bounds) - 1) if bounds[i] <= d["line"])
    problems = []
    for name, d in decls.items():
        if d["let"] and assigned(src, name) and any(name in uses(ch) for i, ch in enumerate(chunks) if i != owner[name]):
            problems.append(f"{name} (line {d['line']}) is a let that's assigned again and used in another part")
    files = []
    E = "E"
    for i, ch in enumerate(chunks):
        used = uses(ch)
        mine = {n for n in decls if owner[n] == i}
        early = sorted(n for n in used if n in decls and owner[n] < i)
        late = sorted(n for n in used if n in decls and owner[n] > i)
        for n in late:
            if decls[n]["kind"] != "function": problems.append(f"part {i} ({'index' if i == len(parts) else parts[i]['file']}) uses {n}, a value declared in a later part (line {decls[n]['line']})")
        is_index = i == len(parts)
        head = []
        if is_index:
            title, file = "the engine handed to the page: every part's names bound, then what the page calls", plan["index"]
        else:
            title, file = parts[i]["title"], parts[i]["file"]
        wrap = lambda names, indent="  ", width=150: _wrap(names, indent, width)
        if i == 0 and preamble: head.append(preamble + "\n//")
        head.append(f"// {plan['header']}: {title}.")
        head.append(f"// One of the engine's files (sim/engine_files.js lists them in order); they share names through {plan['namespace']}.")
        head.append("(function () {")
        head.append('  "use strict";')
        head.append(f"  const {E} = {plan['namespace']} = {plan['namespace']} || {{ link: [] }};")
        if early:
            head.append("  // From the parts before this one.")
            head.append("  const {\n" + wrap(early, "    ") + "\n  } = E;")
        if late:
            head.append("  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).")
            head.append("  let " + wrap(late, "    ").lstrip() + ";")
            head.append("  E.link.push(() => { ({\n" + wrap(late, "    ") + "\n  } = E); });")
        if is_index:
            head.append("  for (const bind of E.link) bind();")
        body = ch.rstrip("\n")
        tail = []
        if mine:
            tail.append("\n  // This part's names, for the others.")
            tail.append("  Object.assign(E, {\n" + wrap(sorted(mine, key=lambda n: decls[n]["line"]), "    ") + "\n  });")
        tail.append("})();")
        text = "\n".join(head) + "\n\n" + body.strip("\n") + "\n" + "\n".join(tail) + "\n"
        files.append((file, text, len(early), len(late), len(mine)))
    if problems:
        print("Can't split as planned:\n  " + "\n  ".join(problems)); return 1
    for file, text, e, l, m in files:
        if "--dry" in sys.argv:
            print(f"{file}: {text.count(chr(10))} lines; declares {m}, takes {e} from earlier parts and {l} from later ones"); continue
        out = os.path.join(root, file)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        io.open(out, "w", encoding="utf8", newline="").write(text.replace("\n", nl))
        print(f"{file}: {text.count(chr(10))} lines; declares {m}, takes {e} from earlier parts and {l} from later ones")
    return 0


def _wrap(names, indent, width):
    out, line = [], indent
    for n in names:
        if len(line) + len(n) + 2 > width and line.strip():
            out.append(line.rstrip()); line = indent
        line += n + ", "
    out.append(line.rstrip().rstrip(","))
    return "\n".join(out)


if __name__ == "__main__":
    sys.exit(main())
