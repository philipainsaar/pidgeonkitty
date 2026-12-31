"""Closes the back of clothes behind the tail, so the tail comes straight through the cloth, and draws bumpy waists and hems smooth.
Run in the repo root (needs python with numpy, scipy and pillow, and node):

  python tools/wardrobe/close_backs/close_backs.py --out <folder>                  all items of settings.json, to look at first
  python tools/wardrobe/close_backs/close_backs.py lace-polo --out <folder>        one item (several are fine)
  python tools/wardrobe/close_backs/close_backs.py lace-polo --write               puts the result into public/models
  --look <folder>   also keeps a flat picture of every back: before, after, and after with the seam

The clothes as they were with their hole come from git (BEFORE), so it can run again and again and never sews twice.
Afterwards: node tools/character/split_friends.mjs (only for the built-in pieces), node tools/wardrobe/measure_room.mjs,
node tools/character/control_rig/fit.mjs <ids>, node tools/character/control_rig/publish.mjs. See README.md in this folder.
"""
import json, os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BEFORE = "b37102e"  # the last commit in which the clothes still have their hole
HERE = Path(__file__).resolve().parent; REPO = HERE.parents[2]
OWN = ("smooth", "after", "skip", "whole", "loose", "noseam", "thin", "tidy", "flap", "iron", "inside", "hem", "for")  # words that are not for plan.py
args = sys.argv[1:]
def option(name):
    if name not in args: return None
    i = args.index(name); value = args[i + 1]; del args[i:i + 2]; return Path(value).resolve()
out, look, write = option("--out"), option("--look"), "--write" in args
ids = [a for a in args if a != "--write"]
items = json.loads((HERE / "settings.json").read_text())["items"]
if bool(out) == write: sys.exit(__doc__)
for i in ids:
    if i not in items: sys.exit(f'No item "{i}" in settings.json. There are: {", ".join(items)}')
if write: out = REPO / "public/models"
out.mkdir(parents=True, exist_ok=True)
pieces = [(i, file, name, nodes, {**items[i]["how"], **items[i]["how"].get("for", {}).get(name, {})}) for i in items for name, (file, nodes) in items[i]["files"].items()]
files = sorted({p[1] for p in pieces if not ids or p[0] in ids})  # a file is always made whole: the built-in pieces share theirs
# The built-in pieces live in the friends' own files. Made from the old version in git, those would lose everything done to the friends since (fur, lids, antennas).
own = [f for f in files if f.endswith("-wardrobe")]
if write and own: sys.exit("Not written: " + ", ".join(own) + " hold the friends themselves, and writing them from git would undo later changes to fur, lids and antennas.\n"
    "Name the other items one by one for --write. For base-tee, base-shorts, rainbow-jacket and panda-jacket use --out and move only those pieces over, or set BEFORE to a newer commit.")

def run(*command):
    r = subprocess.run([str(c) for c in command], capture_output=True, text=True, cwd=REPO)
    if r.returncode: raise RuntimeError((r.stdout + r.stderr).strip()[-600:])
    return r.stdout.strip().replace("\n", " | ")
node = lambda script, *a: run("node", HERE / script, *a)
either = lambda how, *words: "|".join(how[w] for w in words if how.get(w)) or "^$"

def close(file):
    said = []
    with tempfile.TemporaryDirectory(prefix="close-backs-") as t:
        t = Path(t); now = t / "0.glb"; count = 0
        now.write_bytes(subprocess.run(["git", "show", f"{BEFORE}:public/models/{file}.glb"], capture_output=True, check=True, cwd=REPO).stdout)
        def step():
            nonlocal count; count += 1; return t / f"{count}.glb"
        mine = [p for p in pieces if p[1] == file]; flat = lambda p, glb, to: node("flat.mjs", glb, t / to / p[2], p[3], either(p[4], "skip", "loose", "thin"))
        for p in mine:
            if p[4].get("flap"): new = step(); said.append(node("flap.mjs", now, new, *p[4]["flap"])); now = new
        for p in mine:
            if p[4].get("tidy"): new = step(); said.append(node("tidy.mjs", now, new)); now = new
        for p in mine:
            if p[4].get("iron"): new = step(); said.append(node("iron.mjs", now, new, p[3], *p[4]["iron"])); now = new
        for p in mine:
            if p[4].get("smooth"): new = step(); flat(p, now, "flat"); said.append(node("smooth.mjs", t / "flat" / p[2], now, new, json.dumps(p[4]["smooth"]))); now = new
        for p in mine:
            if p[4].get("noseam"): continue
            folder = t / "flat" / p[2]; flat(p, now, "flat"); said.append(run(sys.executable, HERE / "plan.py", folder, json.dumps({k: v for k, v in p[4].items() if k not in OWN})))
            new = step(); said.append(node("sew.mjs", folder, new, p[4].get("skip", "^$"), now, either(p[4], "whole", "loose"))); now = new
            if look: look.mkdir(parents=True, exist_ok=True); shutil.copyfile(folder / "look.png", look / f"{p[2]}.png")
        for p in mine:
            if p[4].get("after"): new = step(); flat(p, now, "last"); said.append(node("smooth.mjs", t / "last" / p[2], now, new, json.dumps(p[4]["after"]))); now = new
        for p in mine:
            if p[4].get("inside"): new = step(); said.append(node("inside.mjs", now, new, *p[4]["inside"])); now = new
        for p in mine:
            if p[4].get("hem"): new = step(); said.append(node("hem.mjs", now, new, p[4]["hem"][0], json.dumps(p[4]["hem"][1]))); now = new
        shutil.copyfile(now, out / f"{file}.glb")
    return f"{file}: " + "\n   ".join(said)

def safe(file):
    try: return close(file)
    except Exception as e: return f"PROBLEM {file}: {e}"
with ThreadPoolExecutor(max(1, min(7, (os.cpu_count() or 4) // 2))) as pool: results = list(pool.map(safe, files))
print("\n".join(results)); sys.exit(any(r.startswith("PROBLEM") for r in results))
