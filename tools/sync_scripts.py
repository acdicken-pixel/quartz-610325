"""Write each engine's script tags into the pages from the one list, sim/engine_files.js.

    python dpr/tools/sync_scripts.py            rewrite the pages that are out of step
    python dpr/tools/sync_scripts.py --check    change nothing; exit 1 if any page is out of step

A page loads an engine between a pair of markers:

    <!-- scripts:fight -->
    <script src="sim/fight/core.js"></script> ...
    <!-- /scripts:fight -->

and this tool keeps what's between them equal to the group's files in sim/engine_files.js, in order. Everything else
in a page is left alone. Run it after adding, removing or renaming an engine file.
"""
import glob, io, os, re, sys

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def groups():
    """{ group: [files] } from sim/engine_files.js."""
    text = io.open(os.path.join(DPR, "sim", "engine_files.js"), encoding="utf8").read()
    body = text[text.index("window.DPR_ENGINE_FILES"):]
    return {name: re.findall(r'"([^"]+)"', files) for name, files in re.findall(r"(\w+):\s*\[(.*?)\]", body, re.S)}


def sync(check=False):
    """The pages out of step (rewritten unless check). Raises on a listed file that doesn't exist."""
    found = groups()
    for name, files in found.items():
        for f in files:
            if not os.path.exists(os.path.join(DPR, f)):
                raise SystemExit(f"sim/engine_files.js lists {f} ({name}), which doesn't exist.")
    changed = []
    for page in sorted(glob.glob(os.path.join(DPR, "*.html"))):
        text = io.open(page, encoding="utf8", newline="").read()
        nl = "\r\n" if "\r\n" in text else "\n"
        new = text
        for name, files in found.items():
            block = f"<!-- scripts:{name} -->{nl}" + "".join(f'<script src="{f}"></script>{nl}' for f in files) + f"<!-- /scripts:{name} -->"
            new = re.sub(rf"<!-- scripts:{name} -->.*?<!-- /scripts:{name} -->", lambda m: block, new, flags=re.S)
        if new != text:
            changed.append(os.path.basename(page))
            if not check:
                io.open(page, "w", encoding="utf8", newline="").write(new)
    return changed


def main():
    check = "--check" in sys.argv
    changed = sync(check)
    if check and changed:
        print("Out of step with sim/engine_files.js: " + ", ".join(changed) + ". Run python dpr/tools/sync_scripts.py")
        return 1
    print(("Rewrote " + ", ".join(changed)) if changed else "Every page matches sim/engine_files.js.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
