"""Portrait-specific trimap, fringe removal and camera noise reduction."""

import cv2 as cv
import numpy as np
from PIL import Image


def ramp(x, start, stop):
    t = np.clip((x - start) / (stop - start), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def blur(x, radius):
    return cv.GaussianBlur(x, (0, 0), radius)


def matte(rgb, wide):
    # Guide curve in half-resolution capture space, clockwise from the hair.
    outline = [
        (304, 310),
        (304, 280),
        (317, 236),
        (350, 175),
        (386, 144),
        (452, 113),
        (491, 116),
        (594, 151),
        (632, 178),
        (683, 216),
        (685, 250),
        (698, 290),
        (679, 365),
        (677, 383),
        (686, 382),
        (691, 390),
        (691, 430),
        (685, 449),
        (685, 467),
        (679, 488),
        (676, 504),
        (671, 511),
        (663, 514),
        (652, 552),
        (694, 592),
        (715, 626),
        (784, 657),
        (891, 723),
        (917, 736),
        (948, 760),
        (965, 798),
        (990, 851),
        (1008, 907),
        (1053, 1080),
        (79, 1080),
        (96, 982),
        (139, 861),
        (158, 819),
        (172, 804),
        (185, 774),
        (236, 738),
        (284, 710),
        (325, 683),
        (345, 642),
        (371, 597),
        (389, 583),
        (375, 561),
        (367, 536),
        (352, 537),
        (343, 531),
        (341, 517),
        (340, 487),
        (329, 449),
        (325, 418),
        (328, 411),
        (340, 412),
        (333, 389),
        (320, 361),
    ]
    coarse = np.zeros(rgb.shape[:2], np.uint8)
    cv.fillPoly(coarse, [2 * np.array(outline, np.int32)], 1)
    dist = cv.distanceTransform(coarse, cv.DIST_L2, 5) - cv.distanceTransform(
        1 - coarse, cv.DIST_L2, 5
    )
    y, x = np.indices(dist.shape, dtype=np.float32) / 2
    gray = blur(cv.cvtColor(rgb, cv.COLOR_RGB2GRAY).astype(np.float32), 1.05)
    # Estimate local wall brightness for fractional coverage of individual hairs.
    wall = cv.dilate(gray, np.ones((77, 77), np.uint8))
    hair = ramp((wall - gray) / np.maximum(60, wall - 44), 0.105, 0.98)
    hair = np.maximum(ramp(dist, 10, 22), hair * ramp(dist, -36, -12))
    # Chroma separates the ears from both the light wall and the cast shadow.
    chroma = blur(rgb[:, :, 0].astype(np.float32) - rgb[:, :, 2], 1.6)
    skin = ramp(chroma, 16, 51)
    skin = np.maximum(ramp(dist, 3, 8), skin * ramp(dist, -7, 0))
    cloth = ramp(120 - gray, 0, 86)
    cloth = np.maximum(ramp(dist, 8, 20), cloth * ramp(dist, -24, -9))
    split = np.where(x < 510, 407, 379)
    join = np.where(x < 510, 582, 553)
    skin = blur(skin.astype(np.float32), 4.5)
    mask = np.where(y < split, hair, np.where(y < join, ramp(skin, 0.18, 0.82), cloth))
    # Enforce interior connectivity at the hair-to-ear seams.
    for transition in [split, join]:
        mask = np.where(abs(y - transition) < 6, np.maximum(mask, ramp(dist, -2, 3)), mask)
    mask *= ramp(blur(wide, 3), 0.88, 1.1)
    return blur(mask.astype(np.float32), 0.72)


def texture(rgb, alpha, path):
    # Smooth camera chroma speckle more than luminance. Do not reshape the face.
    y, cr, cb = cv.split(cv.cvtColor(rgb, cv.COLOR_RGB2YCrCb))
    luma = cv.bilateralFilter(y, 7, 16, 2.3)
    luma = cv.addWeighted(luma, 1.46, blur(luma, 2.4), -0.46, 0)
    color = cv.cvtColor(cv.merge([luma, blur(cr, 5.2), blur(cb, 5.2)]), cv.COLOR_YCrCb2RGB)
    # Remove wall contamination only along the fractional matte.
    amount = ramp(alpha, 0.10, 0.98)[:, :, None]
    inner = cv.erode(color, np.ones((11, 11), np.uint8))
    color = amount * color + (1 - amount) * inner
    rgba = np.dstack([color, alpha * 255]).astype(np.uint8)
    Image.fromarray(rgba).save(path, quality=95, method=6)
