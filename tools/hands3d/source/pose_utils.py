"""Convert Skeleton poses into Blender pose-bone basis rotations (relative to the bind skeleton)."""
import numpy as np
import handgeo as hg


def mat_to_quat(R):
    """3x3 rotation -> (w, x, y, z)"""
    m = R
    t = m[0, 0] + m[1, 1] + m[2, 2]
    if t > 0:
        s = np.sqrt(t + 1.0) * 2
        w = 0.25 * s; x = (m[2, 1] - m[1, 2]) / s; y = (m[0, 2] - m[2, 0]) / s; z = (m[1, 0] - m[0, 1]) / s
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = np.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        w = (m[2, 1] - m[1, 2]) / s; x = 0.25 * s; y = (m[0, 1] + m[1, 0]) / s; z = (m[0, 2] + m[2, 0]) / s
    elif m[1, 1] > m[2, 2]:
        s = np.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        w = (m[0, 2] - m[2, 0]) / s; x = (m[0, 1] + m[1, 0]) / s; y = 0.25 * s; z = (m[1, 2] + m[2, 1]) / s
    else:
        s = np.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        w = (m[1, 0] - m[0, 1]) / s; x = (m[0, 2] + m[2, 0]) / s; y = (m[1, 2] + m[2, 1]) / s; z = 0.25 * s
    q = np.array([w, x, y, z])
    return q / np.linalg.norm(q)


def basis_rotations(rest_sk, posed_sk):
    """Return {joint: (quat_wxyz, loc_xyz_local_cm)} for Blender pose bones.
    posed_sk may have a different wrist transform; wrist location is returned in the rest-bone frame.
    """
    out = {}
    for name in hg.JOINT_ORDER:
        Rb = rest_sk.joints[name][1]; Fb = posed_sk.joints[name][1]
        par = hg.PARENT[name]
        if par is None:
            B = Rb.T @ Fb
            loc = Rb.T @ (posed_sk.joints[name][0] - rest_sk.joints[name][0])
        else:
            Rp = rest_sk.joints[par][1]; Fp = posed_sk.joints[par][1]
            B = Rb.T @ Rp @ Fp.T @ Fb
            # translation of the head relative to where the rigid parent would carry it
            pr, pp = rest_sk.joints[par][0], posed_sk.joints[par][0]
            expected = pp + Fp @ (Rp.T @ (rest_sk.joints[name][0] - pr))
            loc = Rb.T @ Rp @ Fp.T @ (posed_sk.joints[name][0] - expected)
        out[name] = (mat_to_quat(B), loc)
    return out
