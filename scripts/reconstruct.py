"""Estimate the portrait surface locally in the primary camera's pixel coordinates."""

import os
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

import cv2 as cv
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps
from scipy.linalg import orthogonal_procrustes

os.environ.setdefault("MPLCONFIGDIR", str(Path(".cache/mpl").absolute()))
import mediapipe as mp

MODELS = {
    "depth.onnx": (
        "https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx",
        "afb6a5c28f3b6bf1618c6e43f02073ef9dfdc70e937502d51603e57b0a1df10c",
    ),
    "face.task": (
        "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
    ),
}


def model(cache, name):
    url, digest = MODELS[name]
    path = cache / name
    if not path.exists():
        with urlopen(url, timeout=90) as response:
            path.write_bytes(response.read())
    if sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected model contents at {path}")
    return str(path)


def photo(directory, name):
    with Image.open(directory / name) as image:
        return np.array(ImageOps.exif_transpose(image).convert("RGB"))


def fit(primary, support, cache):
    options = mp.tasks.vision.FaceLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=model(cache, "face.task")),
        num_faces=1,
        min_face_detection_confidence=0.65,
    )
    with mp.tasks.vision.FaceLandmarker.create_from_options(options) as detector:

        def detect(image):
            rgb = np.ascontiguousarray(image)
            result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
            points = result.face_landmarks[0]
            h, w = rgb.shape[:2]
            return np.array([[p.x * w, p.y * h, -p.z * w] for p in points])

        # Tight crops keep the detector focused on the subject with margin for the jaw.
        base = detect(primary[240:1560, 360:1680]) + [360, 240, 0]
        views = [detect(support[0][990:2340, 310:1660]), detect(support[1])]
    center = base.mean(axis=0)
    aligned = []
    for view in views:
        coords = view - view.mean(axis=0)
        rot, scale = orthogonal_procrustes(coords, base - center)
        transformed = coords @ rot * (scale / np.sum(coords**2)) + center
        rms = np.sqrt(np.mean((transformed - base) ** 2))
        print(f"Landmark fit per-coordinate RMS {rms:.2f}px")
        if rms > 35 or np.linalg.det(rot) < 0:
            raise ValueError("Incompatible supporting view")
        aligned.append(transformed[:, 2])
    # Never average image-plane positions or color across expressions.
    base[:, 2] = 0.62 * base[:, 2] + 0.38 * np.mean(aligned, axis=0)
    return base


def infer(rgb, cache):
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    session = ort.InferenceSession(
        model(cache, "depth.onnx"), options, providers=["CPUExecutionProvider"]
    )

    def predict(im, size):
        pixels = cv.resize(im, (size, size), interpolation=cv.INTER_AREA) / 255.0
        norm = (pixels - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        tensor = norm.transpose(2, 0, 1)[None].astype(np.float32)
        out = session.run(None, {session.get_inputs()[0].name: tensor})[0].squeeze()
        return cv.resize(out, im.shape[:2][::-1], interpolation=cv.INTER_CUBIC)

    return predict(rgb, 686), predict(rgb[140:1500, 340:1700], 616)
