# Working on PRESENCE

## Start with the checked-in assets

Use Node 24 and run `npm ci`, then `npm run dev`. The application reads five files from `public/portrait/`, selecting one colour texture, one mesh and the shared normal map per visit. No Python step is part of a normal web build.

| Area | Files | Responsibility |
| --- | --- | --- |
| Boot | `index.html`, `src/main.ts` | Accessible controls, deferred renderer import, intro skip and recovery |
| UI | `src/ui/`, `src/style.css` | Button state, keyboard shortcuts, fullscreen, studio inputs and responsive layout |
| Interaction | `src/motion/` | Pointer capture, critically damped springs, time-based particle trail |
| Data | `src/portrait/` | Asset decoding, geometry validation, barycentric edges and point sampling |
| Stage | `src/render/stage.ts` | Draw loop, screen framing, uniforms, intro, disposal and camera |
| Materials | `src/render/shaders/` | Projection, texture sampling, lighting, six studies, point motion and film grain |
| Render helpers | `src/render/{modes,light,atmosphere,quality}.ts` | Blend weights, studio direction, motes and pixel budget |
| Offline reconstruction | `scripts/` | Camera alignment, background matte, colour processing, height and surface normals, triangulation |
| Tests | `tests/portrait.spec.ts` | Asset assertions, interaction, image differences, fallback, layout and timing |

## Reproduce the portrait

Use Python 3.12 on a CPU machine. The pinned MediaPipe wheel needs a compatible platform. On a headless Linux machine, OpenCV may also need system OpenGL libraries. The example assumes a POSIX shell and an unpacked copy of the owner's smaller Camera archive in a **sibling** directory.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r scripts/requirements.txt
python scripts/process.py ../originals --out .cache/review
```

The first run downloads the two public models below into `.cache/models/` and verifies their SHA-256 digests before inference. Pass `--cache /path/to/models` to reuse an offline copy containing `face.task` and `depth.onnx`. The script processes local files in memory. It does not send the photos to a service. Run `diff -r public/portrait .cache/review` to compare results on Linux. For an intentional replacement, omit `--out` to write the five outputs into `public/portrait/`. Small numerical or file encoding differences are possible on other platforms.

| Required filename | Use |
| --- | --- |
| `20261218_125814.jpg` | Primary indoor view, 2160 × 3840 after EXIF orientation. The square crop starts at row 800. It supplies all colour and both monocular depth passes. |
| `20261218_125811.jpg` | A raised-chin view constrains relative landmark depth. |
| `passport_photo.jpg` | A more evenly lit frontal reference constrains relative landmark depth. |

The passport image has fewer pixels across the face. The two outdoor captures in the archive have strong backlighting or severe cropping. Neither outdoor view contributes pixels or landmarks. Originals, archives, model weights and QA screenshots are excluded from version control. Check the staged file list before every push. A new identifiable asset still needs the sitter's permission to share.

## Reconstruction choices

The public markup and [creative bundle](https://assets.itsoffbrand.io/lando/dev-js/lando-by-OFF+BRAND.js) on [landonorris.com](https://landonorris.com/) showed a WebGL canvas, Three.js, shader programs, pointer handlers, GSAP and Rive-driven transitions. PRESENCE borrows the pacing and the idea of a persistent stage. It has one scene with no scroll narrative. Direct Three.js and TypeScript keep the camera, shader state and rendering lifecycle together. React Three Fiber could manage a larger component tree, but this scene needs little component state.

1. **Alignment** — `reconstruct.py` applies EXIF orientation and fits [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker). The support clouds are centered, scaled and rotated to the primary via orthogonal Procrustes alignment. Only landmark Z is averaged, with 62% primary and 19% from each support view. The main image retains its own XY coordinates, expression and texture. The first 468 samples drive the surface.
2. **Texture** — `texture.py` starts with a hand-traced guide. Local wall brightness estimates partial hair coverage. Skin chroma separates the ears from the cast shadow. A separate dark-cloth mask covers the collar and shoulders. The script suppresses colour noise more strongly than luminance noise and removes edge contamination before writing RGBA WebP without original EXIF metadata.
3. **Depth** — [Depth Anything V2 Small, ONNX](https://huggingface.co/onnx-community/depth-anything-v2-small) runs on the broad crop and a face detail crop. `depth.py` fits both predictions to landmark height, pads the silhouette from its interior, and blends in linear interpolation of the landmarks. It limits depth at the hair and torso. Face and neck transitions are specific to these frames. Smoothed height derivatives supply normals.
4. **Mesh** — `mesh.py` merges the landmark coordinates and a staggered lattice, triangulates them with SciPy Delaunay and prunes long background spans. Vertex Z is sampled from the fused field. Baking this displacement avoids a runtime inference or displacement pass.
5. **Projection** — `project.glsl` back-projects vertices at their individual depths, rotates them about a point behind the face, and projects through the same focal length. With zero rotation this restores the original UV locations. The neck attenuates the turn toward stationary shoulders. Larger turns would stretch the sides and invent invisible surfaces. Keep the current angular limits unless additional views support them.

Multi-view photogrammetry would require more overlapping, well-exposed and geometrically distinct angles. Blending the available photographs into a multi-camera texture risks doubling edges at the lips and eyelids. This pipeline uses those views for depth constraints and leaves the primary texture intact.

## Data format and shader conventions

- The two mesh files start with little-endian unsigned 32-bit vertex and triangle counts. Each vertex is three little-endian unsigned 16-bit values. Divide each by 65535, multiply XY by 1080 and decode Z as `value * 512 - 256`. Each triangle is three unsigned 16-bit indices.
- Capture coordinates start at the top left of a 1080-unit square. Z increases toward the viewer. The lossless `surface.webp` stores normal XY remapped from −1…1 to 0…1 in RG. Blue stores clamped interior distance divided by 52. Reconstruct positive normal Z in the fragment shader. Never colour-correct this data texture.
- The display shader grades the photograph in display-referred values. Key diffuse and specular terms, ambient fill and a contour term approximate soft studio light. Existing shadows remain in the texture. Gaze offsets live inside two small iris masks in `face.frag`.
- `Blend` snapshots current material weights when interrupted. The wireframe uses barycentric derivatives of the actual triangles. Points are seeded barycentric samples weighted by projected area with reduced density below the chin. Their displacement uses the last six cursor samples. In Depth the unrotated vertex height drives the palette.
- To adapt the pipeline to another sitter, revisit the crops, matte guide, hair and neck weights, camera origin and gaze masks. Changing filenames alone will misalign the texture.

## Build and test

```sh
npm run build
npx playwright install chromium
npm test
```

A local Chromium can be used in place of a downloaded browser with `CHROMIUM_PATH=/usr/bin/chromium npm test`. The suite starts a loopback-only production preview on port 4173. It needs a fresh build. Vite's strict port check prevents testing another running app. The suite writes screenshots under `test-results/` and prints a frame sample. Playwright uses SwiftShader for portability. For hardware measurements use `npm run preview` in a GPU-enabled browser, inspect the renderer and measure frame times in the Performance panel, including a sustained drag and a particle transition.

When changing the model, compare the neutral view to the original face crop, then inspect both angular limits. Watch the hairline, ear edges, nasal sidewalls, pupils and lip seam. Confirm that the mesh and point studies track the same relief, and test loading with WebGL disabled. See [Verification](VERIFICATION.md) for the recorded results.
