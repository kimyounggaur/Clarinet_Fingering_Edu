"""Load DATA (42 notes, primary/alternate key patterns) from the app HTML, read-only."""
import json, re, os
# The app HTML in the repository root (this file is tools/hands3d/source/appdata.py); set CLARINET_APP_HTML to use another file.
_HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.environ.get("CLARINET_APP_HTML", os.path.normpath(os.path.join(_HERE, "..", "..", "..", "clarinet_solfege_trainer.html")))
def load():
    src = open(APP, encoding="utf-8").read()
    m = re.search(r"const DATA = (\[.*?\]);\n", src, re.S)
    return json.loads(m.group(1))
# The app's finger rules as they were when the poses were solved (before 2026-12-11), kept only for the
# "app_finger_differences" comparison. The app has since been changed to the same assignment as KEY_FINGER_3D
# below, and its PRIORITY / MULTI_PRESS (clarinet_solfege_trainer.html) are the single source of truth.
# tests/hands3d-data.mjs checks the baked poses against the current app.
APP_PRIORITY = {"LT":[1,3],"L1":[4,0,2],"L2":[8],"L3":[13],"L4":[10,9,11,12,14,15,16],"R1":[17,5,7,6],"R2":[18,19],"R3":[20],"R4":[21,22,23,24]}
# physical assignment used for the 3D poses (differences documented in the report)
KEY_FINGER_3D = {1:"LT",3:"LT", 0:"L1",2:"L1",4:"L1", 8:"L2", 13:"L3",7:"L3", 11:"L4",14:"L4",15:"L4",16:"L4",
                 17:"R1",6:"R1",9:"R1",10:"R1", 18:"R2",19:"R2", 20:"R3", 21:"R4",22:"R4",23:"R4",24:"R4"}
LINKED = {5, 12}
def app_finger_of(key, pattern):
    p = set(pattern)
    for f, keys in APP_PRIORITY.items():
        if key in keys: return f
    return None
