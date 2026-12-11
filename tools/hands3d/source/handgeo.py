"""Procedural right-hand skeleton (WebXR joint names) and SDF primitive builder.

Units: centimetres. Hand-local frame of the RIGHT hand:
  +X = ulnar (little-finger side), +Y = distal (toward fingertips), +Z = dorsal (back of hand).
Every bone frame is a 3x3 matrix whose columns are (X lateral, Y along bone, Z dorsal).
Flexion = rotation about local X by a negative angle (Y turns toward -Z, the palmar side).
"""
import numpy as np

FINGERS = ["index", "middle", "ring", "pinky"]
XR_FINGER = {"index": "index-finger", "middle": "middle-finger", "ring": "ring-finger", "pinky": "pinky-finger"}


def rx(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], float)


def ry(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], float)


def rz(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], float)


def nrm(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def frame_from(yaxis, zhint):
    y = nrm(yaxis)
    z = np.asarray(zhint, float) - np.dot(zhint, y) * y
    z = nrm(z)
    x = np.cross(y, z)
    return np.column_stack([x, y, z])


D = np.radians

# ----------------------------------------------------------------------------------------------
# Anatomical parameters (adult, medium hand: ~18.4 cm wrist crease to middle fingertip)
# ----------------------------------------------------------------------------------------------
P = {
    "cmc": {"index": (-1.15, 1.35, 0.30), "middle": (-0.12, 1.45, 0.40), "ring": (0.90, 1.30, 0.28), "pinky": (1.85, 1.00, 0.05)},
    "mcp": {"index": (-2.45, 8.50, 0.02), "middle": (-0.36, 8.95, 0.22), "ring": (1.70, 8.45, 0.10), "pinky": (3.50, 7.35, -0.30)},
    "arch": {"index": -0.10, "middle": -0.02, "ring": 0.10, "pinky": 0.26},
    "len": {"index": (4.15, 2.45, 1.80), "middle": (4.55, 2.82, 1.90), "ring": (4.25, 2.66, 1.84), "pinky": (3.35, 1.98, 1.64)},
    "scale": {"index": 1.00, "middle": 1.04, "ring": 0.97, "pinky": 0.84},
    # half-width / half-thickness stations for an index finger (scaled per finger)
    "w": {"mcp": 1.02, "pip": 0.95, "dip": 0.85, "tip": 0.74},
    "h": {"mcp": 0.90, "pip": 0.80, "dip": 0.70, "tip": 0.59},
    "thumb_cmc": (-1.30, 2.30, -0.85),
    "thumb_dir": (-0.56, 0.76, -0.30),
    "thumb_nail": (-0.78, -0.08, 0.62),
    "thumb_len": (4.15, 3.15, 2.50),
}

# relaxed bind pose (degrees)
BIND_POSE = {
    "index": dict(abd=7, mcp=14, pip=22, dip=12, twist=0),
    "middle": dict(abd=0, mcp=16, pip=25, dip=14, twist=0),
    "ring": dict(abd=-7, mcp=18, pip=27, dip=15, twist=0),
    "pinky": dict(abd=-15, mcp=20, pip=26, dip=14, twist=0),
    "thumb": dict(cmc_abd=0, cmc_flex=4, cmc_twist=0, mcp_abd=0, mcp=14, ip=18),
}


class Skeleton:
    """Forward kinematics. joints[name] = (pos(3), R(3x3)); bones run from joint to its child."""

    def __init__(self, pose=None, wrist_R=None, wrist_pos=None, mc_flex=None):
        self.pose = {k: dict(v) for k, v in BIND_POSE.items()}
        if pose:
            for k, v in pose.items():
                self.pose.setdefault(k, {}).update(v)
        self.wR = np.eye(3) if wrist_R is None else np.asarray(wrist_R, float)
        self.wp = np.zeros(3) if wrist_pos is None else np.asarray(wrist_pos, float)
        self.mc_flex = mc_flex or {}
        self.joints = {}
        self.extra = {}
        self._build()

    def W(self, p):
        return self.wp + self.wR @ np.asarray(p, float)

    def _build(self):
        J = self.joints
        J["wrist"] = (self.wp.copy(), self.wR @ np.eye(3))
        Zh = np.array([0, 0, 1.0])
        for f in FINGERS:
            c = np.array(P["cmc"][f]); m = np.array(P["mcp"][f])
            zh = nrm(Zh + P["arch"][f] * np.array([1.0, 0, 0]))
            Rmc = frame_from(m - c, zh)
            # optional metacarpal flexion (cupping of ring/little finger) about the CMC
            mf = self.mc_flex.get(f, 0.0)
            if mf:
                Rmc = Rmc @ rx(-D(mf))
                m = c + Rmc[:, 1] * np.linalg.norm(np.array(P["mcp"][f]) - c)
            pz = self.pose[f]
            L1, L2, L3 = P["len"][f]
            Rp = Rmc @ rz(D(pz["abd"])) @ ry(D(pz.get("twist", 0))) @ rx(-D(pz["mcp"]))
            pip = m + Rp[:, 1] * L1
            Rm = Rp @ rx(-D(pz["pip"]))
            dip = pip + Rm[:, 1] * L2
            Rd = Rm @ rx(-D(pz["dip"]))
            tip = dip + Rd[:, 1] * L3
            n = XR_FINGER[f]
            J[n + "-metacarpal"] = (self.W(c), self.wR @ Rmc)
            J[n + "-phalanx-proximal"] = (self.W(m), self.wR @ Rp)
            J[n + "-phalanx-intermediate"] = (self.W(pip), self.wR @ Rm)
            J[n + "-phalanx-distal"] = (self.W(dip), self.wR @ Rd)
            J[n + "-tip"] = (self.W(tip), self.wR @ Rd)
        # thumb
        t = self.pose["thumb"]
        c = np.array(P["thumb_cmc"])
        Rt0 = frame_from(P["thumb_dir"], P["thumb_nail"])
        Rmc = Rt0 @ rz(D(t["cmc_abd"])) @ rx(-D(t["cmc_flex"])) @ ry(D(t["cmc_twist"]))
        L1, L2, L3 = P["thumb_len"]
        mcp = c + Rmc[:, 1] * L1
        Rp = Rmc @ rz(D(t.get("mcp_abd", 0))) @ rx(-D(t["mcp"]))
        ip = mcp + Rp[:, 1] * L2
        Rd = Rp @ rx(-D(t["ip"]))
        tip = ip + Rd[:, 1] * L3
        J["thumb-metacarpal"] = (self.W(c), self.wR @ Rmc)
        J["thumb-phalanx-proximal"] = (self.W(mcp), self.wR @ Rp)
        J["thumb-phalanx-distal"] = (self.W(ip), self.wR @ Rd)
        J["thumb-tip"] = (self.W(tip), self.wR @ Rd)


JOINT_ORDER = ["wrist",
               "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"]
for _f in FINGERS:
    _n = XR_FINGER[_f]
    JOINT_ORDER += [_n + "-metacarpal", _n + "-phalanx-proximal", _n + "-phalanx-intermediate", _n + "-phalanx-distal", _n + "-tip"]

PARENT = {"wrist": None, "thumb-metacarpal": "wrist", "thumb-phalanx-proximal": "thumb-metacarpal",
          "thumb-phalanx-distal": "thumb-phalanx-proximal", "thumb-tip": "thumb-phalanx-distal"}
for _f in FINGERS:
    _n = XR_FINGER[_f]
    PARENT[_n + "-metacarpal"] = "wrist"
    PARENT[_n + "-phalanx-proximal"] = _n + "-metacarpal"
    PARENT[_n + "-phalanx-intermediate"] = _n + "-phalanx-proximal"
    PARENT[_n + "-phalanx-distal"] = _n + "-phalanx-intermediate"
    PARENT[_n + "-tip"] = _n + "-phalanx-distal"
CHILD = {}
for _k, _v in PARENT.items():
    if _v is not None and not _k.startswith("wrist"):
        CHILD.setdefault(_v, []).append(_k)


# ----------------------------------------------------------------------------------------------
# SDF primitives
# ----------------------------------------------------------------------------------------------
REC = 40


class Prims:
    def __init__(self):
        self.recs = []

    def _rec(self, typ, op, k, bbmin, bbmax, params):
        r = np.zeros(REC, np.float32)
        r[0], r[1], r[2] = typ, op, k
        r[3:6] = bbmin; r[6:9] = bbmax
        r[9:9 + len(params)] = params
        self.recs.append(r)

    def ellipsoid(self, c, R, radii, k=0.0, op=0):
        c = np.asarray(c, float); radii = np.asarray(radii, float)
        m = radii.max()
        self._rec(1, op, k, c - m, c + m, np.concatenate([c, R[:, 0], R[:, 1], R[:, 2], radii]))

    def capsule(self, A, B, R, wA, wB, hA, hB, offA=0.0, offB=0.0, capf=1.0, k=0.0, op=0):
        """R: frame whose X/Z define the cross-section axes (Y is taken from A->B)."""
        A = np.asarray(A, float); B = np.asarray(B, float)
        Y = nrm(B - A)
        X = R[:, 0] - np.dot(R[:, 0], Y) * Y; X = nrm(X)
        Z = np.cross(X, Y)
        Z = Z if np.dot(Z, R[:, 2]) > 0 else -Z
        X = np.cross(Y, Z)
        m = max(wA, wB, hA, hB) + max(abs(offA), abs(offB)) + 0.05
        lo = np.minimum(A, B) - m; hi = np.maximum(A, B) + m
        self._rec(2, op, k, lo, hi, np.concatenate([A, B, X, Z, [wA, wB, hA, hB, offA, offB, capf]]))

    def ring(self, c, R, a, cc, rg, zlim=0.25, side=-1.0, xlim=0.95, k=0.03):
        c = np.asarray(c, float)
        m = max(a, cc) + rg + 0.05
        self._rec(3, 1, k, c - m, c + m, np.concatenate([c, R[:, 0], R[:, 1], R[:, 2], [a, cc, rg, zlim, side, xlim]]))

    def groove(self, A, B, r, k=0.03):
        """plain round capsule subtracted (crease segment)"""
        R = frame_from(np.asarray(B) - np.asarray(A), [0, 0, 1] if abs(nrm(np.asarray(B) - np.asarray(A))[2]) < 0.9 else [1, 0, 0])
        self.capsule(A, B, R, r, r, r, r, capf=1.0, k=k, op=1)

    def array(self):
        return np.array(self.recs, np.float32)


def finger_sizes(f):
    s = P["scale"][f]
    w = {k: v * s for k, v in P["w"].items()}
    h = {k: v * s for k, v in P["h"].items()}
    return s, w, h


def build_prims(sk, details=True):
    """Return Prims for a skeleton (already posed). Coordinates are those of sk.joints."""
    pr = Prims()
    J = sk.joints
    wp, wR = J["wrist"]
    X, Y, Z = wR[:, 0], wR[:, 1], wR[:, 2]

    def H(v):  # hand-local -> world
        return sk.W(v)

    # ---------------- forearm & wrist ----------------
    pr.capsule(H((0.18, -9.0, 0.10)), H((0.28, 1.2, 0.02)), wR, 3.00, 2.70, 2.05, 1.52, 0.05, 0.18, capf=0.9, k=0.0)
    pr.ellipsoid(H((2.30, -0.35, 0.62)), wR, (0.40, 0.55, 0.36), k=0.7)   # ulnar styloid
    pr.ellipsoid(H((-2.25, -0.15, 0.15)), wR, (0.32, 0.6, 0.38), k=0.7)    # radial styloid

    # ---------------- palm (metacarpal pillars) ----------------
    for f in FINGERS:
        c, Rmc = J[XR_FINGER[f] + "-metacarpal"]
        m, Rp = J[XR_FINGER[f] + "-phalanx-proximal"]
        s = P["scale"][f]
        wA, wB = 1.16 * s, 1.10 * s
        hA, hB = 1.22 * s, 1.04 * s
        pr.capsule(c, m - Rmc[:, 1] * 0.15, Rmc, wA, wB, hA, hB, offA=0.62, offB=0.42, capf=0.8, k=1.05)
        # metacarpal head (dorsal knuckle)
        pr.ellipsoid(m + Rmc[:, 2] * 0.24 - Rmc[:, 1] * 0.22, Rmc, (0.62 * s, 0.66 * s, 0.54 * s), k=0.40)
        # distal palmar pad under each MCP
        pr.ellipsoid(m - Rmc[:, 2] * 0.78 + Rmc[:, 1] * 0.25, Rmc, (0.86 * s, 0.95 * s, 0.52 * s), k=0.45)
        # extensor tendon on the dorsum
        if details:
            pr.capsule(H((0.15 + 0.4 * P["cmc"][f][0], 0.8, 0.82)), m + Rmc[:, 2] * 0.50 - Rmc[:, 1] * 1.2, Rmc,
                       0.085, 0.075, 0.07, 0.06, capf=1.0, k=0.42)

    # palm body: hypothenar & central pad & thenar
    pr.ellipsoid(H((2.55, 3.55, -0.62)), wR @ rz(D(-6)), (1.10, 2.85, 1.02), k=0.8)          # hypothenar
    pr.ellipsoid(H((0.35, 5.0, -1.18)), wR, (2.5, 2.55, 0.78), k=0.95)                     # palm centre
    pr.ellipsoid(H((0.45, 4.4, 0.28)), wR, (3.0, 3.7, 0.52), k=0.95)                       # smooth dorsum
    tmc, Rt = J["thumb-metacarpal"]
    tmp, _ = J["thumb-phalanx-proximal"]
    th_c = tmc + (tmp - tmc) * 0.42 - Rt[:, 2] * 0.55 + (H((0, 0, 0)) - H((1, 0, 0))) * -0.35
    pr.ellipsoid(th_c, frame_from(tmp - tmc, Rt[:, 2]), (1.50, 2.45, 1.22), k=0.9)           # thenar eminence
    # first web space (thumb-index)
    im, _ = J["index-finger-phalanx-proximal"]
    web_a = tmc + (tmp - tmc) * 0.88
    web_b = im - Y * 1.25
    pr.capsule(web_a, web_b, frame_from(web_b - web_a, Z), 0.85, 0.75, 0.50, 0.48, offA=0.12, offB=0.2, capf=1.0, k=0.85)
    web_c = tmc + (tmp - tmc) * 0.55
    pr.capsule(web_c, im - Y * 2.6, frame_from(im - Y * 2.6 - web_c, Z), 1.0, 0.9, 0.75, 0.7, offA=0.2, offB=0.25, capf=1.0, k=0.9)

    # ---------------- fingers ----------------
    for f in FINGERS:
        n = XR_FINGER[f]
        s, w, h = finger_sizes(f)
        m, Rp = J[n + "-phalanx-proximal"]
        pip, Rm = J[n + "-phalanx-intermediate"]
        dip, Rd = J[n + "-phalanx-distal"]
        tip, _ = J[n + "-tip"]
        L1, L2, L3 = P["len"][f]
        # shafts
        pr.capsule(m - Rp[:, 1] * 0.25, pip, Rp, w["mcp"], w["pip"], h["mcp"], h["pip"], 0.10 * s, 0.05 * s, capf=0.9, k=0.55)
        pr.capsule(pip, dip, Rm, w["pip"] * 0.97, w["dip"], h["pip"] * 0.95, h["dip"], 0.04 * s, 0.03 * s, capf=0.9, k=0.28)
        tipc = dip + Rd[:, 1] * (L3 - 0.62 * s)
        pr.capsule(dip, tipc, Rd, w["dip"] * 0.98, w["tip"], h["dip"] * 0.96, h["tip"], 0.02 * s, 0.06 * s, capf=1.05, k=0.22)
        # fingertip rounding and pulp (palmar pads)
        pr.ellipsoid(tipc + Rd[:, 2] * 0.02, Rd, (w["tip"] * 1.0, 0.62 * s, h["tip"] * 1.02), k=0.2)
        pr.ellipsoid(dip + Rd[:, 1] * (0.56 * L3) - Rd[:, 2] * 0.24 * s, Rd, (0.70 * s, 0.66 * s, 0.44 * s), k=0.24)
        pr.ellipsoid(pip + Rm[:, 1] * (0.52 * L2) - Rm[:, 2] * 0.28 * s, Rm, (0.74 * s, 0.86 * s, 0.42 * s), k=0.26)
        pr.ellipsoid(m + Rp[:, 1] * (0.55 * L1) - Rp[:, 2] * 0.32 * s, Rp, (0.82 * s, 1.35 * s, 0.48 * s), k=0.32)
        # dorsal knuckle bumps
        Zj = nrm(Rp[:, 2] + Rm[:, 2]); Rj = frame_from(nrm(Rp[:, 1] + Rm[:, 1]), Zj)
        pr.ellipsoid(pip + Zj * 0.40 * s - Rj[:, 1] * 0.05, Rj, (0.60 * s, 0.46 * s, 0.38 * s), k=0.22)
        Zj2 = nrm(Rm[:, 2] + Rd[:, 2]); Rj2 = frame_from(nrm(Rm[:, 1] + Rd[:, 1]), Zj2)
        pr.ellipsoid(dip + Zj2 * 0.33 * s - Rj2[:, 1] * 0.04, Rj2, (0.52 * s, 0.34 * s, 0.32 * s), k=0.18)
        # webbing between fingers (palmar side, base of proximal phalanx)
        if f != "pinky":
            nxt = FINGERS[FINGERS.index(f) + 1]
            m2, Rp2 = J[XR_FINGER[nxt] + "-phalanx-proximal"]
            a = m + Rp[:, 1] * 1.05 - Rp[:, 2] * 0.35
            b = m2 + Rp2[:, 1] * 1.05 - Rp2[:, 2] * 0.35
            pr.capsule(a, b, frame_from(b - a, nrm(Rp[:, 2] + Rp2[:, 2])), 0.50 * s, 0.50 * s, 0.36 * s, 0.36 * s, capf=1.0, k=0.45)
        if details:
            # palmar flexion creases (double at PIP, single at DIP, digital crease at base)
            Rpip = frame_from(nrm(Rp[:, 1] + Rm[:, 1]), nrm(Rp[:, 2] + Rm[:, 2]))
            for dy in (-0.10 * s, 0.10 * s):
                pr.ring(pip + Rpip[:, 1] * dy, Rpip, w["pip"] * 1.00, h["pip"] * 1.02, 0.05, zlim=0.25, side=-1, xlim=0.95, k=0.03)
            Rdip = frame_from(nrm(Rm[:, 1] + Rd[:, 1]), nrm(Rm[:, 2] + Rd[:, 2]))
            pr.ring(dip + Rdip[:, 1] * 0.02, Rdip, w["dip"] * 1.0, h["dip"] * 1.02, 0.048, zlim=0.25, side=-1, xlim=0.95, k=0.03)
            # dorsal skin wrinkles over PIP (3) and DIP (2)
            for dy in (-0.16, 0.0, 0.16):
                pr.ring(pip + Rpip[:, 1] * dy * s + Rpip[:, 2] * 0.06, Rpip, w["pip"] * 1.02, h["pip"] * 1.10, 0.020, zlim=0.55, side=1, xlim=0.55, k=0.02)
            for dy in (-0.07, 0.08):
                pr.ring(dip + Rdip[:, 1] * dy * s + Rdip[:, 2] * 0.04, Rdip, w["dip"] * 1.02, h["dip"] * 1.08, 0.018, zlim=0.55, side=1, xlim=0.5, k=0.02)

    # ---------------- thumb ----------------
    tmc, Rt = J["thumb-metacarpal"]
    tmp, Rtp = J["thumb-phalanx-proximal"]
    tip_, Rtd = J["thumb-phalanx-distal"]
    ttip, _ = J["thumb-tip"]
    L1, L2, L3 = P["thumb_len"]
    pr.capsule(tmc, tmp, Rt, 1.18, 1.04, 1.08, 0.92, 0.32, 0.16, capf=0.9, k=0.75)
    pr.capsule(tmp - Rtp[:, 1] * 0.2, tip_, Rtp, 1.06, 1.02, 0.90, 0.80, 0.08, 0.05, capf=0.9, k=0.4)
    ttc = tip_ + Rtd[:, 1] * (L3 - 0.72)
    pr.capsule(tip_, ttc, Rtd, 1.02, 0.90, 0.80, 0.66, 0.03, 0.08, capf=1.05, k=0.25)
    pr.ellipsoid(ttc + Rtd[:, 2] * 0.03, Rtd, (0.90, 0.74, 0.68), k=0.22)
    pr.ellipsoid(tip_ + Rtd[:, 1] * (0.55 * L3) - Rtd[:, 2] * 0.28, Rtd, (0.84, 0.82, 0.50), k=0.26)
    pr.ellipsoid(tmp + Rtp[:, 1] * (0.5 * L2) - Rtp[:, 2] * 0.30, Rtp, (0.86, 1.05, 0.48), k=0.3)
    Zj = nrm(Rt[:, 2] + Rtp[:, 2]); Rj = frame_from(nrm(Rt[:, 1] + Rtp[:, 1]), Zj)
    pr.ellipsoid(tmp + Zj * 0.42, Rj, (0.70, 0.55, 0.45), k=0.3)
    Zj2 = nrm(Rtp[:, 2] + Rtd[:, 2]); Rj2 = frame_from(nrm(Rtp[:, 1] + Rtd[:, 1]), Zj2)
    pr.ellipsoid(tip_ + Zj2 * 0.36, Rj2, (0.62, 0.40, 0.36), k=0.2)
    if details:
        Rip = frame_from(nrm(Rtp[:, 1] + Rtd[:, 1]), nrm(Rtp[:, 2] + Rtd[:, 2]))
        pr.ring(tip_ + Rip[:, 1] * 0.02, Rip, 0.96, 0.78, 0.045, zlim=0.30, side=-1, xlim=0.9, k=0.03)
        Rmp = frame_from(nrm(Rt[:, 1] + Rtp[:, 1]), nrm(Rt[:, 2] + Rtp[:, 2]))
        for dy in (-0.12, 0.12):
            pr.ring(tmp + Rmp[:, 1] * dy, Rmp, 1.00, 0.86, 0.04, zlim=0.35, side=-1, xlim=0.85, k=0.03)
        for dy in (-0.12, 0.05, 0.2):
            pr.ring(tip_ + Rip[:, 1] * dy + Rip[:, 2] * 0.05, Rip, 0.98, 0.82, 0.02, zlim=0.55, side=1, xlim=0.5, k=0.02)
    return pr


def palm_crease_paths():
    """Palm lines in hand-local (x, y) coords; z is found by ray casting onto the palmar surface."""
    heart = [(3.55, 6.15), (2.6, 6.55), (1.6, 6.85), (0.6, 7.15), (-0.4, 7.45), (-1.2, 7.75), (-1.7, 8.05)]
    head = [(-3.05, 6.30), (-2.2, 6.05), (-1.2, 5.75), (-0.2, 5.40), (0.8, 5.05), (1.8, 4.75), (2.5, 4.55)]
    life = [(-3.05, 6.25), (-2.35, 5.6), (-1.85, 4.8), (-1.55, 3.9), (-1.42, 3.0), (-1.38, 2.2), (-1.32, 1.6)]
    wrist1 = [(-2.4, 0.95), (-1.2, 0.80), (0.0, 0.75), (1.2, 0.78), (2.3, 0.90)]
    wrist2 = [(-2.2, 0.35), (-1.0, 0.22), (0.2, 0.2), (1.4, 0.26), (2.3, 0.38)]
    return {"heart": (heart, 0.055), "head": (head, 0.05), "life": (life, 0.055), "wrist1": (wrist1, 0.035), "wrist2": (wrist2, 0.03)}
