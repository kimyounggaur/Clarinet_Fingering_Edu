"""Finger IK on the 3D clarinet + hold-pose optimisation.
Both hands are solved with the RIGHT-hand model; the left hand is solved in the X-mirrored world.
All lengths in cm.
"""
import math
import numpy as np
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as Rot
import handgeo as hg
import clarinet as cl

D = np.radians
FING = hg.FINGERS
LOC = {}
for f in FING:
    c = np.array(hg.P["cmc"][f]); m = np.array(hg.P["mcp"][f])
    zh = hg.nrm(np.array([0, 0, 1.0]) + hg.P["arch"][f] * np.array([1.0, 0, 0]))
    LOC[f] = dict(c=c, m=m, Rmc=hg.frame_from(m - c, zh), L=hg.P["len"][f], s=hg.P["scale"][f])
TCMC = np.array(hg.P["thumb_cmc"]); RT0 = hg.frame_from(hg.P["thumb_dir"], hg.P["thumb_nail"])
TL = hg.P["thumb_len"]

# joint variables: fingers (abd, twist, mcp, pip, dip); thumb (cmc_abd, cmc_flex, cmc_twist, mcp_abd, mcp, ip)
F_LO = D(np.array([-25, -12, -8, 0, 0])); F_HI = D(np.array([25, 12, 95, 110, 85]))
F_PREF = D(np.array([0, 0, 35, 48, 28]))
T_LO = D(np.array([-45, -40, -40, -20, -15, -10])); T_HI = D(np.array([60, 60, 40, 20, 60, 80]))
T_PREF = D(np.array([10, 10, 0, 0, 15, 20]))


def finger_fk(f, q, Rw, pw):
    L = LOC[f]
    Rmc = Rw @ L["Rmc"]; m = pw + Rw @ L["m"]
    Rp = Rmc @ hg.rz(q[0]) @ hg.ry(q[1]) @ hg.rx(-q[2])
    pip = m + Rp[:, 1] * L["L"][0]
    Rm = Rp @ hg.rx(-q[3]); dip = pip + Rm[:, 1] * L["L"][1]
    Rd = Rm @ hg.rx(-q[4]); tip = dip + Rd[:, 1] * L["L"][2]
    return dict(m=m, pip=pip, dip=dip, tip=tip, Rp=Rp, Rm=Rm, Rd=Rd, s=L["s"], L=L["L"])


def thumb_fk(q, Rw, pw):
    c = pw + Rw @ TCMC
    Rmc = Rw @ RT0 @ hg.rz(q[0]) @ hg.rx(-q[1]) @ hg.ry(q[2])
    mcp = c + Rmc[:, 1] * TL[0]
    Rp = Rmc @ hg.rz(q[3]) @ hg.rx(-q[4]); ip = mcp + Rp[:, 1] * TL[1]
    Rd = Rp @ hg.rx(-q[5]); tip = ip + Rd[:, 1] * TL[2]
    return dict(m=c, pip=mcp, dip=ip, tip=tip, Rp=Rmc, Rm=Rp, Rd=Rd, s=1.12, L=TL)


def contact(ch, kind):
    s = ch["s"]; L3 = ch["L"][2]; Rd, Rm, Rp = ch["Rd"], ch["Rm"], ch["Rp"]
    if kind == "pad":
        return ch["dip"] + Rd[:, 1] * 0.58 * L3 - Rd[:, 2] * 0.60 * s, -Rd[:, 2]
    if kind == "tip":
        return ch["dip"] + Rd[:, 1] * 0.95 * L3 - Rd[:, 2] * 0.22 * s, hg.nrm(Rd[:, 1] - 0.6 * Rd[:, 2])
    if kind == "side_mid":
        p = ch["pip"] + Rm[:, 1] * 0.35 * ch["L"][1] - Rm[:, 0] * 0.55 * s - Rm[:, 2] * 0.45 * s
        return p, hg.nrm(-0.65 * Rm[:, 0] - 0.75 * Rm[:, 2])
    if kind == "side_prox":
        p = ch["m"] + Rp[:, 1] * 0.78 * ch["L"][0] - Rp[:, 0] * 0.80 * s - Rp[:, 2] * 0.25 * s
        return p, hg.nrm(-0.85 * Rp[:, 0] - 0.5 * Rp[:, 2])
    if kind == "dorsal_ip":
        return ch["dip"] + Rd[:, 1] * 0.25 * L3 + Rd[:, 2] * 0.62 * s, Rd[:, 2]
    raise ValueError(kind)


def body_radius_v(z):
    z = np.asarray(z, float)
    r = np.where(z > 0.0, 1.50, np.where(z > -23.2, 1.36, 1.42))
    t = np.clip((-44.5 - z) / 11.5, 0, 1)
    return np.where(z < -44.5, 1.55 + 1.85 * t ** 2.2, r)


def body_penalty(ch, skip_last=False):
    pts, rads = [], []
    s = ch["s"]
    segs = [(ch["m"], ch["pip"], 0.85 * s), (ch["pip"], ch["dip"], 0.75 * s), (ch["dip"], ch["tip"], 0.66 * s)]
    for a, b, r in segs:
        for t in (0.15, 0.5, 0.85):
            pts.append(a + (b - a) * t); rads.append(r)
    pts = np.array(pts); rads = np.array(rads)
    d = np.hypot(pts[:, 0], pts[:, 1])
    rb = body_radius_v(pts[:, 2])
    pen = np.maximum(0.0, rb + rads + 0.05 - d)
    return float(np.sum(pen ** 2)) / 0.01


def target_cost(ch, q, tgt, pref, lo, hi, w_nat=0.12, coupling=True):
    c = 0.0
    for (kind, P, N, tol, wn) in tgt:
        p, n = contact(ch, kind)
        c += np.sum((p - P) ** 2) / tol ** 2
        if wn > 0:
            c += wn * (1.0 + float(np.dot(n, N))) ** 2 * 4
    c += w_nat * float(np.sum(((q - pref) / D(30)) ** 2))
    if coupling and len(q) == 5:
        c += 0.3 * ((q[4] - 0.68 * q[3]) / D(18)) ** 2
        c += 2.0 * (max(0.0, D(8) - q[2]) / D(10)) ** 2          # avoid MCP hyperextension
    c += 3.0 * body_penalty(ch)
    if len(q) == 5 and any(t[0] in ("side_mid", "side_prox") for t in tgt):
        c += 1.5 * (max(0.0, D(35) - q[3]) / D(15)) ** 2           # keep the finger curved when rolling onto side keys
    return c


def solve_finger(f, Rw, pw, tgt, q0=None, iters=200):
    thumb = f == "thumb"
    lo, hi, pref = (T_LO, T_HI, T_PREF) if thumb else (F_LO, F_HI, F_PREF)
    q0 = pref.copy() if q0 is None else np.clip(q0, lo, hi)

    def fun(q):
        ch = thumb_fk(q, Rw, pw) if thumb else finger_fk(f, q, Rw, pw)
        return target_cost(ch, q, tgt, pref, lo, hi)
    r = minimize(fun, q0, method="L-BFGS-B", bounds=list(zip(lo, hi)), options=dict(maxiter=iters))
    return r.x, r.fun


def wrist_from(x):
    return Rot.from_rotvec(x[:3]).as_matrix(), np.asarray(x[3:6], float)


# ----------------------------------------------------------------------------------------------
# target sets for one hand (in the right-hand solving frame)
# ----------------------------------------------------------------------------------------------
def kp(k, mirror, extra=0.0):
    p, n = cl.key_point(k, extra)
    if mirror:
        p = cl.mirror_x(p); n = cl.mirror_x(n)
    return p, n


def hand_targets(side):
    """side 'L' (mirrored) or 'R'. Returns {finger: {label: target-list}} and home labels."""
    m = side == "L"
    T = {}
    if side == "L":
        p3, n3 = kp(3, m); p1, n1 = kp(1, m)
        T["thumb"] = {
            "3": [("pad", p3, n3, 0.12, 1.0)],
            "1": [("tip", p1, n1, 0.15, 0.5)],
            "1+3": [("pad", p3 + np.array([0, 0, 0.30]), n3, 0.15, 1.0), ("tip", p1, n1, 0.18, 0.3)],
            "hover": [("pad", p3 + n3 * 0.9, n3, 0.35, 0.6)],
        }
        p4, n4 = kp(4, m); p0, n0 = kp(0, m); p2, n2 = kp(2, m)
        T["index"] = {"4": [("pad", p4, n4, 0.12, 1.0)], "0": [("side_mid", p0, n0, 0.15, 0.6)],
                      "2": [("side_mid", p2, n2, 0.15, 0.6)], "hover": [("pad", p4 + n4 * 1.1, n4, 0.35, 0.6)]}
        p8, n8 = kp(8, m)
        T["middle"] = {"8": [("pad", p8, n8, 0.12, 1.0)], "hover": [("pad", p8 + n8 * 1.1, n8, 0.35, 0.6)]}
        p13, n13 = kp(13, m); p7, n7 = kp(7, m)
        T["ring"] = {"13": [("pad", p13, n13, 0.12, 1.0)], "7": [("pad", p7, n7, 0.15, 0.8)],
                     "hover": [("pad", p13 + n13 * 1.1, n13, 0.35, 0.6)]}
        T["pinky"] = {str(k): [("pad",) + kp(k, m) + (0.15, 0.8)] for k in (11, 14, 15, 16)}
        p15, n15 = kp(15, m)
        T["pinky"]["hover"] = [("pad", p15 + n15 * 0.9, n15, 0.35, 0.6)]
    else:
        ptr, ntr = cl.thumb_rest_point()
        T["thumb"] = {"rest": [("dorsal_ip", ptr, np.array([0, 0, -1.0]), 0.18, 0.6)]}
        p17, n17 = kp(17, m)
        T["index"] = {"17": [("pad", p17, n17, 0.12, 1.0)], "hover": [("pad", p17 + n17 * 1.1, n17, 0.35, 0.6)]}
        for k in (6, 9, 10):
            T["index"][str(k)] = [("side_prox",) + kp(k, m) + (0.18, 0.6)]
        p9, n9 = kp(9, m); p10, n10 = kp(10, m)
        T["index"]["9+10"] = [("side_prox", (p9 + p10) / 2, hg.nrm(n9 + n10), 0.18, 0.6)]
        p18, n18 = kp(18, m); p19, n19 = kp(19, m)
        T["middle"] = {"18": [("pad", p18, n18, 0.12, 1.0)], "19": [("pad", p19, n19, 0.15, 0.8)],
                       "hover": [("pad", p18 + n18 * 1.1, n18, 0.35, 0.6)]}
        p20, n20 = kp(20, m)
        T["ring"] = {"20": [("pad", p20, n20, 0.12, 1.0)], "hover": [("pad", p20 + n20 * 1.1, n20, 0.35, 0.6)]}
        T["pinky"] = {str(k): [("pad",) + kp(k, m) + (0.15, 0.8)] for k in (21, 22, 23, 24)}
        p23, n23 = kp(23, m)
        T["pinky"]["hover"] = [("pad", p23 + n23 * 0.9, n23, 0.35, 0.6)]
    return T


def forearm_dir(side):
    # direction from wrist toward elbow, in the solving frame (mirrored for the left hand)
    d = np.array([-0.49, 0.87, -0.08]) if side == "R" else np.array([-0.48, 0.81, -0.37])
    return hg.nrm(d)


def hold_cost(x, side, T, cache, verbose=False):
    Rw, pw = wrist_from(x)
    total = 0.0
    for f, labels in T.items():
        for lab, tgt in labels.items():
            key = (f, lab)
            q0 = cache.get(key)
            q, c = solve_finger(f, Rw, pw, tgt, q0, iters=60)
            cache[key] = q
            w = 0.6 if lab == "hover" else 1.0
            total += w * c
            if verbose:
                print(f"   {f:7s} {lab:6s} cost={c:7.3f} q={np.degrees(q).round(0)}")
    # priors: forearm direction, palm facing the instrument, MCPs off the body
    fa = -Rw[:, 1]
    total += 25.0 * (1 - float(np.dot(fa, forearm_dir(side)))) ** 2
    pc = pw + Rw @ np.array([0.4, 5.0, -1.2])
    to_axis = hg.nrm(np.array([-pc[0], -pc[1], 0.0]))
    total += 4.0 * max(0.0, 0.5 - float(np.dot(-Rw[:, 2], to_axis))) ** 2
    for f in FING:
        mp = pw + Rw @ LOC[f]["m"]
        d = math.hypot(mp[0], mp[1])
        total += 20.0 * max(0.0, cl.body_radius(mp[2]) + 1.3 - d) ** 2
    return total


def initial_wrist(side):
    Y = -forearm_dir(side)
    Zd = hg.nrm(np.cross(Y, np.array([0, 0, -1.0])) * -1)   # dorsal: away from the instrument
    Zd = hg.nrm(np.array([-0.87, -0.49, 0.0]) - np.dot([-0.87, -0.49, 0.0], Y) * Y)
    Rw = hg.frame_from(Y, Zd)
    zc = -28.8 if side == "R" else -11.4
    mid = np.array([-3.6, -0.9, zc])
    pw = mid - Rw @ LOC["middle"]["m"]
    return np.concatenate([Rot.from_matrix(Rw).as_rotvec(), pw])


def wrist_prior(x, side):
    Rw, pw = wrist_from(x)
    total = 12.0 * (1 - float(np.dot(-Rw[:, 1], forearm_dir(side)))) ** 2
    pc = pw + Rw @ np.array([0.4, 5.0, -1.2])
    to_axis = hg.nrm(np.array([-pc[0], -pc[1], 0.0]))
    total += 6.0 * max(0.0, 0.6 - float(np.dot(-Rw[:, 2], to_axis))) ** 2
    for f in FING:
        mp = pw + Rw @ LOC[f]["m"]
        d = math.hypot(mp[0], mp[1])
        total += 20.0 * max(0.0, cl.body_radius(mp[2]) + 1.4 - d) ** 2
    # knuckle line roughly parallel to the instrument (ulnar side down)
    total += 4.0 * (1 + float(np.dot(Rw[:, 0], [0, 0, 1.0]))) ** 2 * 0.25
    return total


def optimise_hold(side, iters=400, verbose=True):
    T = hand_targets(side)
    items = [(f, lab, tgt) for f, labels in T.items() for lab, tgt in labels.items()]
    x0 = initial_wrist(side)
    qs = []
    Rw0, pw0 = wrist_from(x0)
    for f, lab, tgt in items:      # initial IK at the initial wrist (deterministic start)
        q, _ = solve_finger(f, Rw0, pw0, tgt, None, iters=300)
        qs.append(q)
    sizes = [len(q) for q in qs]
    offs = np.cumsum([6] + sizes)[:-1]
    X0 = np.concatenate([x0] + qs)
    los = [-np.inf] * 6; his = [np.inf] * 6
    for f, lab, tgt in items:
        lo, hi = (T_LO, T_HI) if f == "thumb" else (F_LO, F_HI)
        los += list(lo); his += list(hi)
    W = [0.6 if lab == "hover" else 1.0 for f, lab, tgt in items]

    def term(i, wx, q):
        f, lab, tgt = items[i]
        Rw, pw = wx
        thumb = f == "thumb"
        ch = thumb_fk(q, Rw, pw) if thumb else finger_fk(f, q, Rw, pw)
        lo, hi, pref = (T_LO, T_HI, T_PREF) if thumb else (F_LO, F_HI, F_PREF)
        return W[i] * target_cost(ch, q, tgt, pref, lo, hi)

    def total(X):
        wx = wrist_from(X[:6])
        return wrist_prior(X[:6], side) + sum(term(i, wx, X[offs[i]:offs[i] + sizes[i]]) for i in range(len(items)))

    def fg(X):
        wx = wrist_from(X[:6])
        terms = [term(i, wx, X[offs[i]:offs[i] + sizes[i]]) for i in range(len(items))]
        F = wrist_prior(X[:6], side) + sum(terms)
        G = np.zeros_like(X)
        h = 1e-5
        for j in range(6):
            Xp = X.copy(); Xp[j] += h
            G[j] = (total(Xp) - F) / h
        for i in range(len(items)):
            for k in range(sizes[i]):
                q = X[offs[i]:offs[i] + sizes[i]].copy(); q[k] += h
                G[offs[i] + k] = (term(i, wx, q) - terms[i]) / h
        return F, G

    F0 = total(X0)
    r = minimize(fg, X0, jac=True, method="L-BFGS-B", bounds=list(zip(los, his)), options=dict(maxiter=iters))
    X = r.x
    cache = {(f, lab): X[offs[i]:offs[i] + sizes[i]].copy() for i, (f, lab, tgt) in enumerate(items)}
    if verbose:
        print(side, "cost", round(F0, 2), "->", round(r.fun, 2), "iters", r.nit, r.message)
        wx = wrist_from(X[:6])
        for i, (f, lab, tgt) in enumerate(items):
            q = cache[(f, lab)]
            ch = thumb_fk(q, *wx) if f == "thumb" else finger_fk(f, q, *wx)
            perr = max(np.linalg.norm(contact(ch, t[0])[0] - t[1]) for t in tgt)
            print(f"   {f:7s} {lab:6s} cost={term(i, wx, q):7.3f} poserr={perr:5.2f}cm q={np.degrees(q).round(0)}")
    return X[:6], T, cache
