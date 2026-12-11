"""Solve per-note hand poses (both hands) for all 42 primary + 19 alternate fingerings + rest.
Writes tmp/note_poses.json with, per note and side, the wrist pose (solving frame) and joint angles.
"""
import sys, os, json, pickle, time, math
import numpy as np
from scipy.optimize import minimize
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import handgeo as hg, clarinet as cl, ik, appdata as ad

D = np.radians


def labels_for(pattern, side):
    p = set(pattern)
    lab = {}
    if side == "L":
        lab["thumb"] = "1+3" if (1 in p and 3 in p) else ("3" if 3 in p else ("1" if 1 in p else "hover"))
        lab["index"] = "4" if 4 in p else ("0" if 0 in p else ("2" if 2 in p else "hover"))
        lab["middle"] = "8" if 8 in p else "hover"
        lab["ring"] = "13" if 13 in p else ("7" if 7 in p else "hover")
        lab["pinky"] = next((str(k) for k in (11, 16, 15, 14) if k in p), "hover")
    else:
        lab["thumb"] = "rest"
        if 17 in p:
            lab["index"] = "17"
        elif 9 in p and 10 in p:
            lab["index"] = "9+10"
        else:
            lab["index"] = next((str(k) for k in (6, 9, 10) if k in p), "hover")
        lab["middle"] = "18" if 18 in p else ("19" if 19 in p else "hover")
        lab["ring"] = "20" if 20 in p else "hover"
        linked24 = 15 in p or 16 in p
        lab["pinky"] = next((str(k) for k in (22, 21, 23, 24) if k in p and not (k == 24 and linked24)), "hover")
    return lab


def solve_note(side, labels, hold_x, T, cache, prev=None):
    fingers = ["thumb", "index", "middle", "ring", "pinky"]
    qs0 = [cache[(f, labels[f])] for f in fingers]
    q_hold = [cache[(f, labels[f])].copy() for f in fingers]
    sizes = [len(q) for q in qs0]
    offs = np.cumsum([6] + sizes)[:-1]
    X0 = np.concatenate([np.zeros(6)] + qs0)
    los, his = [-np.inf] * 6, [np.inf] * 6
    for f in fingers:
        lo, hi = (ik.T_LO, ik.T_HI) if f == "thumb" else (ik.F_LO, ik.F_HI)
        los += list(lo); his += list(hi)
    R0, p0 = ik.wrist_from(hold_x)

    def wrist(dx):
        from scipy.spatial.transform import Rotation as Rot
        Rd = Rot.from_rotvec(dx[:3]).as_matrix()
        return Rd @ R0, p0 + dx[3:6]

    def term(i, wx, q):
        f = fingers[i]; tgt = T[f][labels[f]]
        thumb = f == "thumb"
        ch = ik.thumb_fk(q, *wx) if thumb else ik.finger_fk(f, q, *wx)
        lo, hi, pref = (ik.T_LO, ik.T_HI, ik.T_PREF) if thumb else (ik.F_LO, ik.F_HI, ik.F_PREF)
        c = ik.target_cost(ch, q, tgt, pref, lo, hi)
        c += 0.08 * float(np.sum(((q - q_hold[i]) / D(20)) ** 2))
        return c

    def reg(dx):
        return float(np.sum((dx[3:6] / 0.45) ** 2) + np.sum((dx[:3] / D(5)) ** 2)) * 0.6

    def total(X):
        wx = wrist(X[:6])
        return reg(X[:6]) + sum(term(i, wx, X[offs[i]:offs[i] + sizes[i]]) for i in range(5))

    def fg(X):
        wx = wrist(X[:6])
        terms = [term(i, wx, X[offs[i]:offs[i] + sizes[i]]) for i in range(5)]
        F = reg(X[:6]) + sum(terms)
        G = np.zeros_like(X); h = 1e-5
        for j in range(6):
            Xp = X.copy(); Xp[j] += h; G[j] = (total(Xp) - F) / h
        for i in range(5):
            for k in range(sizes[i]):
                q = X[offs[i]:offs[i] + sizes[i]].copy(); q[k] += h
                G[offs[i] + k] = (term(i, wx, q) - terms[i]) / h
        return F, G

    r = minimize(fg, X0, jac=True, method="L-BFGS-B", bounds=list(zip(los, his)), options=dict(maxiter=300))
    X = r.x
    wx = wrist(X[:6])
    out = {"wrist_R": wx[0].tolist(), "wrist_p": wx[1].tolist(), "labels": labels, "q": {}, "err": {}}
    for i, f in enumerate(fingers):
        q = X[offs[i]:offs[i] + sizes[i]]
        out["q"][f] = q.tolist()
        ch = ik.thumb_fk(q, *wx) if f == "thumb" else ik.finger_fk(f, q, *wx)
        out["err"][f] = float(max(np.linalg.norm(ik.contact(ch, t[0])[0] - t[1]) for t in T[f][labels[f]]))
    out["cost"] = float(r.fun)
    out["dwrist_cm"] = float(np.linalg.norm(X[3:6])); out["dwrist_deg"] = float(np.degrees(np.linalg.norm(X[:3])))
    return out


if __name__ == "__main__":
    data = ad.load()
    notes = [("rest", [])]
    for n in data:
        notes.append((n["id"], n["primary"]))
        if n["alternate"]:
            notes.append((n["id"] + "_alt", n["alternate"]))
    res = {}
    t0 = time.time()
    for side in ("L", "R"):
        h = pickle.load(open(os.path.join(HERE, "tmp", f"hold_{side}.pkl"), "rb"))
        T = ik.hand_targets(side)
        for nid, pat in notes:
            lab = labels_for(pat, side)
            o = solve_note(side, lab, h["x"], T, h["cache"])
            res.setdefault(nid, {})[side] = o
            bad = {f: round(e, 2) for f, e in o["err"].items() if o["labels"][f] != "hover" and e > 0.35}
            if bad or nid in ("rest", "E3", "A4", "Ds4", "B4"):
                print(f"{side} {nid:8s} dwrist={o['dwrist_cm']:.2f}cm/{o['dwrist_deg']:.1f}deg cost={o['cost']:.1f} {o['labels']} bad={bad}")
    json.dump(res, open(os.path.join(HERE, "tmp", "note_poses.json"), "w"))
    print("done", len(res), "notes", round(time.time() - t0, 1), "s")
