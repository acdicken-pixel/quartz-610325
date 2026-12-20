"""Dungeon Mister's 2024 feat ratings for each class (1-5), for the consensus matrix's pass rules (tools/consensus_report.py).

    python dpr/tools/fetch_guide_ratings.py

Reads https://dungeonmister.com's per-class feat guides (the "feats by score" tables, or the "Feat (n/5)" paragraphs where a page has no
tables) and writes imports/consensus_runs/guide_ratings.json: { source, fetched, classes: { fighter: { "great weapon master": 5, ... } } }.
Only the scores are kept, not the guides' text.
"""
import html, json, os, re, time, urllib.request

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(DPR, "imports", "consensus_runs", "guide_ratings.json")
BASE = "https://dungeonmister.com/guides/feats/"
PAGES = {c: f"{c}-feat-guide-dnd-2024/" for c in ["barbarian", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "wizard", "artificer"]}
PAGES.update({"bard": "bard-feats-dnd-2024/", "warlock": "warlock-feats-dnd-2024/"})


def text(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).replace("’", "'").strip()


def scores(page):
    out = {}
    # Tables: a row "<td>5/5</td><td>Great weapon master, heavy armor master, ...</td>".
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        cells = [text(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, re.S)]
        if len(cells) >= 2 and re.fullmatch(r"\d/5", cells[0]):
            for f in re.split(r",\s*", cells[1]):
                if f:
                    out[f.lower()] = int(cells[0][0])
    # Paragraphs: "Great weapon master (5/5) - ...", where the tables didn't give it.
    for p in re.findall(r"<(?:p|li)[^>]*>(.*?)</(?:p|li)>", page, re.S):
        m = re.match(r"([A-Z][^()]{2,45}?)\s*\((\d)/5\)", text(p))
        if m and m.group(1).lower().strip() not in out:
            out[m.group(1).lower().strip()] = int(m.group(2))
    return out


def main():
    res = {"source": "Dungeon Mister 2024 feat guides by class (dungeonmister.com/guides/feats/)", "fetched": time.strftime("%Y-%m-%d"), "classes": {}}
    for c, path in PAGES.items():
        req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0 (rules-research script)"})
        try:
            page = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")
            res["classes"][c] = scores(page)
            print(c, len(res["classes"][c]))
        except Exception as e:
            print(c, "failed:", e)
        time.sleep(1)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(res, f, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
