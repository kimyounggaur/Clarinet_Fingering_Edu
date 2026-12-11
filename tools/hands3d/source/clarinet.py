"""3D B-flat clarinet reference layout (Boehm system) keyed to the app's key IDs 0-24.
World frame (Blender): Z = clarinet axis (mouthpiece up), front (tone holes) = -Y, back (thumb) = +Y,
player's left = +X. Units: cm. Angle th: 0 = front, +90 = player's left, 180 = back, -90 = player's right.
"""
import math
import numpy as np

# body profile: (z_top, z_bottom, radius) per section, cm
SECTIONS = {
    "mouthpiece": (14.0, 5.5, None),
    "barrel": (6.0, 0.0, 1.50),
    "upper": (0.0, -23.2, 1.36),
    "lower": (-23.2, -44.5, 1.42),
    "bell": (-44.5, -56.0, None),
}


def body_radius(z):
    if z > 6.0:
        return 1.25
    if z > 0.0:
        return 1.50 + 0.10 * math.sin(math.pi * z / 6.0)
    if z > -23.2:
        return 1.36
    if z > -44.5:
        return 1.42
    t = min(max((-44.5 - z) / 11.5, 0), 1)
    return 1.55 + 1.85 * t ** 2.2


def surf(th_deg, z, off=0.0):
    th = math.radians(th_deg)
    r = body_radius(z) + off
    return np.array([r * math.sin(th), -r * math.cos(th), z]), np.array([math.sin(th), -math.cos(th), 0.0])


# kind: ring (finger pad closes a ringed tone hole), hole (plain), spatula/lever (touch piece), linked (no finger)
KEYS = {
    0: dict(name="A key", z=-6.1, th=6, kind="spatula", off=0.55, size=(0.65, 1.9)),
    1: dict(name="Register key", z=-6.5, th=186, kind="lever", off=0.45, size=(0.75, 1.3)),
    2: dict(name="G# key", z=-6.9, th=30, kind="spatula", off=0.55, size=(0.75, 1.5)),
    3: dict(name="Thumb ring", z=-8.0, th=180, kind="ring", off=0.30, size=(1.15, 1.15)),
    4: dict(name="Ring 1 (L1)", z=-8.8, th=0, kind="ring", off=0.30, size=(1.15, 1.15)),
    5: dict(name="Cap between L1-L2 (linked)", z=-10.1, th=16, kind="linked", off=0.25, size=(0.55, 0.55)),
    6: dict(name="Side trill keys 1-2", z=-20.4, th=-82, kind="side", off=0.55, size=(0.6, 2.2)),
    7: dict(name="Left sliver key (Eb/Bb)", z=-12.7, th=20, kind="lever", off=0.40, size=(0.5, 1.4)),
    8: dict(name="Ring 2 (L2)", z=-11.4, th=0, kind="ring", off=0.30, size=(1.15, 1.15)),
    9: dict(name="Side key 3", z=-21.7, th=-86, kind="side", off=0.55, size=(0.6, 1.0)),
    10: dict(name="Side key 4 (Eb/Bb)", z=-22.8, th=-88, kind="side", off=0.55, size=(0.6, 1.0)),
    11: dict(name="C#/G# lever (left pinky)", z=-17.0, th=58, kind="lever", off=0.60, size=(0.7, 1.2)),
    12: dict(name="C#/G# pad (linked)", z=-15.2, th=-38, kind="linked", off=0.45, size=(0.9, 0.9)),
    13: dict(name="Ring 3 (L3)", z=-14.0, th=0, kind="ring", off=0.30, size=(1.0, 1.0)),
    14: dict(name="Left F/C lever", z=-19.6, th=62, kind="lever", off=0.65, size=(0.7, 1.1)),
    15: dict(name="Left E/B lever", z=-18.8, th=44, kind="lever", off=0.65, size=(0.75, 1.6)),
    16: dict(name="Left F#/C# lever", z=-18.2, th=68, kind="lever", off=0.65, size=(0.7, 1.4)),
    17: dict(name="Ring 4 (R1)", z=-26.2, th=0, kind="ring", off=0.30, size=(1.15, 1.15)),
    18: dict(name="Ring 5 (R2)", z=-28.8, th=0, kind="ring", off=0.30, size=(1.15, 1.15)),
    19: dict(name="B/F# sliver (R2)", z=-30.1, th=-16, kind="lever", off=0.40, size=(0.5, 1.2)),
    20: dict(name="Ring 6 (R3)", z=-31.4, th=0, kind="ring", off=0.30, size=(1.2, 1.2)),
    21: dict(name="Right F#/C# lever", z=-34.3, th=-68, kind="lever", off=0.65, size=(0.7, 1.4)),
    22: dict(name="Right Ab/Eb lever", z=-33.3, th=-58, kind="lever", off=0.65, size=(0.7, 1.1)),
    23: dict(name="Right E/B lever", z=-34.8, th=-42, kind="lever", off=0.65, size=(0.75, 1.6)),
    24: dict(name="Right F/C lever", z=-35.8, th=-60, kind="lever", off=0.65, size=(0.7, 1.1)),
}
THUMB_REST = dict(z=-27.3, th=180, off=1.05)


def key_point(k, extra=0.0):
    K = KEYS[k]
    return surf(K["th"], K["z"], K["off"] + extra)


def thumb_rest_point():
    p, n = surf(THUMB_REST["th"], THUMB_REST["z"] - 0.55, THUMB_REST["off"] - 0.45)
    return p, n


def mirror_x(p):
    p = np.array(p, float).copy(); p[..., 0] *= -1
    return p
