"""Build a Delaunay surface and a cheaper level of detail. Units are 1080-grid pixels."""

import cv2 as cv
import numpy as np
from scipy.spatial import Delaunay, cKDTree


def triangulate(z, alpha, landmarks, path, pitch):
    # Regular equilateral lattice outside the features. Keep the landmarks inside.
    row, col = np.mgrid[0 : int(1080 / (pitch * 0.866)) + 2, 0 : int(1080 / pitch) + 2]
    uv = np.column_stack([(pitch * (col + (row % 2) * 0.5)).ravel(), (row * pitch * 0.866).ravel()])
    uv = uv.clip(0, 1079)
    key = landmarks[:468, :2] / 2
    key = key[np.unique(np.round(key / 2), axis=0, return_index=True)[1]]
    uv = uv[cKDTree(key).query(uv)[0] > pitch * 0.55]
    coords = np.unique(np.vstack([key, uv]), axis=0)
    mask = cv.resize(alpha, (1080, 1080), interpolation=cv.INTER_AREA)
    margin = 2 * round(pitch * 1.4) + 1
    keep = cv.dilate(mask, np.ones((margin, margin), np.uint8))
    coords = coords[keep[tuple(coords.astype(int).T[::-1])] > 0.03]
    tris = Delaunay(coords).simplices
    corners = coords[tris]
    longest = np.linalg.norm(corners - np.roll(corners, 1, axis=1), axis=2).max(axis=1)
    tris = tris[longest < pitch * 3.5]
    heights = cv.remap(z, coords[:, None, :].astype(np.float32), None, cv.INTER_LINEAR).ravel()
    # File starts with two uint32 counts, followed by uint16 xyz triples and indices.
    packed = np.column_stack([coords / 1080, (heights + 256) / 512])
    assert len(coords) < 65536 and np.all((packed >= 0) & (packed <= 1))
    with path.open("wb") as target:
        np.array([len(coords), len(tris)], dtype="<u4").tofile(target)
        np.rint(packed * 65535).astype("<u2").tofile(target)
        tris.astype("<u2").tofile(target)
    print(path.name, len(coords), "vertices", len(tris), "triangles")
