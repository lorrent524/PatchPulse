"""Verify the frozen PatchPulse case offline or regenerate its HTML and daily CSV."""
from argparse import ArgumentParser
import html
import json
import re

from src import silk
from src.analysis import ROOT, analyze, check, daily_csv, load
from src.check_dates import check as verify_dates
from src.check_exports import verify_csv, verify_md


def read(name):
    return (ROOT / name).read_text(encoding="utf-8-sig")


def render(study):
    payload = json.dumps(study, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    for symbol in "<>&\u2028\u2029":
        payload = payload.replace(symbol, f"\\u{ord(symbol):04x}")
    page = read("src/template.html")
    slots = {
        "MOTH": silk.moth(),
        "MARK": silk.logo(),
        "CSS": read("src/style.css"),
        "APP": read("src/trend.js") + "\n" + read("src/case.js"),
        "DATA": payload,
    }
    for key, value in slots.items():
        marker = f"@@{key}@@"
        check(page.count(marker) == 1, f"unexpected marker {key}")
        page = page.replace(marker, value)
    check(not re.search("@@[A-Z]+@@", page), "unresolved template slot")
    # Match the original standalone Windows release on every platform.
    return page.replace("\n", "\r\n").encode("utf-8")


def render_lab():
    page = read("src/lab.html")
    scripts = "\n;\n".join(read(f"src/{part}.js") for part in ("intake", "events08", "pulse08", "app08"))
    phrases = read("src/phrases08.js")
    check("</script" not in (scripts + phrases).lower(), "inline script")
    for marker, content in {"JS": scripts, "PHRASES": phrases, "CSS": read("src/lab.css"),
                            "MARK": silk.logo(), "MOTH": silk.moth()}.items():
        check(page.count(f"@@{marker}@@") == 1, f"lab slot {marker}")
        page = page.replace(f"@@{marker}@@", content)
    return page.encode("utf-8")


def compute():
    verify_dates(load(ROOT / "data/date-receipt.json"))
    metrics = analyze(load(ROOT / "data/counts.json"))
    topics = load(ROOT / "data/topics.json")
    events = load(ROOT / "data/events.json")
    phases = metrics["phases"]
    dates = [event["posted_utc"][:10] for event in events["events"]]
    check(dates == [p["start"] for p in phases[1:]], "announcement dates")
    verify_csv(read("results/topics.csv"), phases, topics["labels"])
    verify_md(read("results/checks.md"), topics["briefs"], phases)
    page = render(dict(**metrics, **topics, official=events))
    # The desk is a frozen standalone application. Keep its embedded case in sync.
    desk = read("docs/workbench.html")
    embedded = html.escape(page.decode("utf-8").replace("\r\n", "\n"), quote=True)
    desk, count = re.subn(r'(id="case073" srcdoc=")[^"]*(")', lambda m: m[1]+embedded+m[2], desk)
    check(count == 1, "embedded case slot")
    return {"results/daily.csv": daily_csv(metrics), "docs/case.html": page,
            "docs/index.html": page, "docs/lab.html": render_lab(),
            "docs/workbench.html": desk.replace("\n","\r\n").encode("utf-8")}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Rebuild the case page, refresh its copy in the workbench, and write the daily CSV")
    args = parser.parse_args()
    outputs = compute()
    for name, result in outputs.items():
        path = ROOT / name
        if args.write:
            path.write_bytes(result)
        check(path.read_bytes() == result, f"changed output {name}")
    print("PASS 0.8.2 lab + case homepage: 51 days, 4 periods, 32 topic rows, 8 English notes, post dates, CSV and HTML")


if __name__ == "__main__":
    main()
