"""Join part_<i>.json files from build_control_rig.py.  python merge_motion.py <parts dir> <n> <out.json> [moves.py]"""
import json, sys, importlib.util
from pathlib import Path
D, n, out, *src = sys.argv[1:]; parts = [json.loads((Path(D) / f'part_{i}.json').read_text()) for i in range(int(n))]
spec = importlib.util.spec_from_file_location('moves', src[0] if src else Path(__file__).with_name('moves.py')); m = importlib.util.module_from_spec(spec); sys.dont_write_bytecode = True; spec.loader.exec_module(m)
clips = {c['name']: c for p in parts for c in p['clips']}; missing = [k for k in m.MOVES if k not in clips]
if missing: sys.exit(f'missing moves: {missing}')
parts[0]['clips'] = [clips[k] for k in m.MOVES]; Path(out).write_text(json.dumps(parts[0], separators=(',', ':'))); print('merged', len(clips), 'moves')
