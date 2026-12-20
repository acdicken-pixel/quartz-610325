"""The Compare page's own test: drives compare.html in a headless browser and checks what it shows.

    python dpr/tools/compare_test.py

tests.html covers the engine and the storage modules; this covers the page (running and queueing sweeps, Stop and
Finish, a failed worker, the measures and views, the baseline, outdated marks, the backup). The steps are in
tools/compare_test.js, run on the real page by tools/probe.py. A few minutes: it plays several small sweeps.
Exit code 0 when every check passes.
"""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception: pass
    env = dict(os.environ, PROBE_TIMEOUT=os.environ.get("PROBE_TIMEOUT", "1500"), PYTHONIOENCODING="utf-8")
    # The Compare page, then the party page (its layout, Run fights and the deep dive, moved there 5 Dec 2026).
    bad = 0
    for js, page, label in [("compare_test.js", "compare.html", "Compare page"), ("party_test.js", "party.html", "Party page")]:
        if len(sys.argv) > 1 and sys.argv[1] not in (js, page, label.split()[0].lower()):
            continue
        r = subprocess.run([sys.executable, os.path.join(HERE, "probe.py"), os.path.join(HERE, js), f"--page={page}"], capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
        out = r.stdout
        try:
            checks = json.loads(out[out.index("{"):])["checks"]
        except Exception:
            print(f"The {label} test gave no result:\n" + (out + r.stderr)[-2000:]); bad = 2; continue
        failed = [c for c in checks if not c["ok"]]
        for c in failed:
            print(f"  FAIL {c['name']} {c['detail']}")
        print(f"{label}: {len(checks) - len(failed)} of {len(checks)} checks pass")
        if failed: bad = bad or 1
    return bad


if __name__ == "__main__":
    sys.exit(main())
