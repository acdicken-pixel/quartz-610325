"""A trimmed copy of the committed simulator for running the consensus matrix on GitHub's machines.

    python dpr/tools/matrix_snapshot.py <empty folder outside the project>

Adam, 15 Dec 2026: GitHub is only for making the matrix faster, and the public repo held too much sensitive information.
The copy is the last commit (git archive: tracked files only) with no history, and without what the matrix doesn't need:
the notes and handovers (every top-level .md), imports/ except the matrix's cells and guide ratings, the tests, the
audit tools and the real party's chart baseline (data/calibration_baseline.json). Code comments keep first names. The real characters (builds/party.js, builds/party_sheets.js) become empty stand-ins: the matrix plays the
template and yardstick builds only, and those two files aren't in the engine's fingerprint, so the engine id is the same.
The folder gets a fresh git repository with one commit by a neutral author, ready to push to a short-lived repo.
"""
import io, os, shutil, subprocess, sys, tarfile

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP_IMPORTS = {"imports/consensus_runs/cells.json", "imports/consensus_runs/guide_ratings.json"}
STUBS = {
    "builds/party.js": "// Stand-in for the trimmed matrix snapshot (tools/matrix_snapshot.py): no real characters.\n"
                       "window.DPR_BUILDS = window.DPR_BUILDS || [];\n",
    "builds/party_sheets.js": "// Stand-in for the trimmed matrix snapshot (tools/matrix_snapshot.py): no real characters.\n"
                              "window.DPR_PARTY_SHEETS = [];\n",
}


def dropped(path):
    if "/" not in path and path.lower().endswith(".md"):
        return True
    if path.startswith("imports/"):
        return path not in KEEP_IMPORTS
    # the real party's measured baseline (the Party page's chart) and the app's own preview settings
    return path.startswith(("tests/", "tools/audit/", ".claude/")) or path in ("tests.html", "data/item_guides.md", "data/calibration_baseline.json")


def main():
    if len(sys.argv) != 2:
        print(__doc__); return 2
    out = os.path.abspath(sys.argv[1])
    if out.startswith(DPR + os.sep) or out == DPR:
        print("The copy must go outside the project."); return 2
    if os.path.exists(out) and os.listdir(out):
        print(f"{out} isn't empty."); return 2
    os.makedirs(out, exist_ok=True)
    tar = subprocess.run(["git", "archive", "--format=tar", "HEAD"], cwd=DPR, capture_output=True, check=True).stdout
    n = 0
    with tarfile.open(fileobj=io.BytesIO(tar)) as t:
        for m in t.getmembers():
            if m.isfile() and not dropped(m.name):
                t.extract(m, out); n += 1
    for rel, text in STUBS.items():
        with open(os.path.join(out, rel), "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
    open(os.path.join(out, "imports", "consensus_runs", "results.jsonl"), "w").close()
    head = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=DPR, capture_output=True, text=True).stdout.strip()
    env = dict(os.environ, GIT_AUTHOR_NAME="matrix", GIT_AUTHOR_EMAIL="matrix@localhost", GIT_COMMITTER_NAME="matrix", GIT_COMMITTER_EMAIL="matrix@localhost")
    for cmd in (["git", "init", "-q", "-b", "main"], ["git", "add", "-A"], ["git", "commit", "-q", "-m", f"Matrix snapshot of {head}"]):
        subprocess.run(cmd, cwd=out, check=True, env=env)
    print(f"{n} files from {head} -> {out} (stand-ins: {', '.join(STUBS)})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
