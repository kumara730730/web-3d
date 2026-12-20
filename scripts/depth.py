"""Fuse aligned facial depth with full-frame monocular relief; build geometric normals."""

import cv2 as cv
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import distance_transform_edt
from texture import blur, ramp


def relief(wide, detail, pts, alpha):
    # Work at 1080². All world-space distances are half-resolution pixels.
    y, x = np.indices((1080, 1080), dtype=np.float32)
    whole = cv.resize(wide, (1080, 1080), interpolation=cv.INTER_AREA)
    local = np.zeros_like(whole)
    local[70:750, 170:850] = cv.resize(detail, (680, 680), interpolation=cv.INTER_AREA)
    mask = cv.resize(alpha, (1080, 1080), interpolation=cv.INTER_AREA)
    inner = cv.distanceTransform((mask > 0.8).astype("uint8"), cv.DIST_L2, 5)
    # Extend foreground depth across the contour to avoid a wall of stretched triangles.
    nearest = distance_transform_edt(inner < 9, return_distances=False, return_indices=True)

    def pad(a):
        return a[tuple(nearest)]

    whole = pad(whole)
    local = pad(local)
    # Match both relative-depth fields to the scale of the fitted landmarks.
    points = pts[:468] / 2.0
    px, py = points[:, :2].round().astype("int32").T

    def calibrate(field):
        a, b = np.polyfit(field[py, px], points[:, 2], 1)
        return (a * field + b).clip(-150, 92)

    face = calibrate(local)
    wide_z = calibrate(whole)
    weight = 0.68 * ramp(y, 735, 640) * ramp(y, 85, 145) * ramp(abs(x - 510), 315, 240)
    z = blur(wide_z * (1 - weight) + face * weight, 5.5)
    # Dampen hair volume and chest perspective, retain a distinctly receding neck.
    z -= 42 * ramp(290 - y, 0, 125)
    torso = -106 - 0.00034 * (x - 530) ** 2 + 0.29 * wide_z
    z = z * (1 - ramp(y, 650, 815)) + torso * ramp(y, 650, 815)
    # The two rows of lip landmarks almost coincide. Avoid ill-conditioned interpolation.
    _, idx = np.unique(np.round(points[:, :2] / 2), axis=0, return_index=True)
    model = LinearNDInterpolator(points[idx, :2], points[idx, 2])
    fitted = model(x, y).astype("float32")
    valid = np.isfinite(fitted)
    feather = cv.distanceTransform(valid.astype("uint8"), cv.DIST_L2, 5)
    mix = 0.72 * ramp(feather, 1, 46)
    smooth = blur(np.where(valid, np.clip(fitted, -154, 89), z), 5.6)
    z = z * (1 - mix) + mix * smooth
    # Prevent lighting bands at the top of the fitted forehead and nasal sidewalls.
    softness = 0.68 * ramp(y, 360, 286) + 0.32 * ramp(y, 399, 443) * ramp(y, 544, 501)
    z = z * (1 - softness) + blur(z, 19) * softness
    # Round the silhouette, limiting compression at the ears.
    z = blur(z - 21 * (1 - ramp(inner, 0, 29)), 4.8)
    return z, inner


def normals(z, inner):
    # In view space y points up. Encode the x and y of a front-facing unit normal.
    gy, gx = np.gradient(0.75 * blur(z, 4.2) + 0.25 * blur(z, 11))
    length = np.sqrt(1 + gx * gx + gy * gy)
    return np.stack(
        [0.5 - 0.5 * gx / length, 0.5 + 0.5 * gy / length, np.minimum(inner / 52, 1)], axis=-1
    )
