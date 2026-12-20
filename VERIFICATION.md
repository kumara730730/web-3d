# Verification record

The release was built on Linux with Node 24.22.3, npm 11.19.1 and Python 3.12.14. Browser checks used Playwright with headless Chromium 156.0.8078.79, WebGL 2 through ANGLE and the SwiftShader software renderer.

## Results

| Check | Outcome |
| --- | --- |
| `npm run build` | Passed TypeScript checking and the Vite production build. |
| `CHROMIUM_PATH=/usr/bin/chromium npm test` | 10 of 10 tests passed against the built site. The final run took about 1.4 minutes. |
| Rebuild from source images | Both model downloads passed their digest checks. Reprocessing the three required images with an empty model cache produced five byte-identical files on this machine. |
| Browser errors | No console errors or uncaught page exceptions during the instrumented successful rendering and interaction paths. Tests for missing files intentionally abort requests. |
| Reality timing | Approximately 17.6 animation frames per second in a 3.5-second sample at 960 × 640 CSS pixels with a 691 × 460 adaptive drawing buffer. This was CPU software rendering. The 60 FPS target on capable hardware remains unverified. |

## What was exercised

1. Loaded both meshes, checked depth ordering between the nose, cheeks, eyes and ear, and sampled finite particle coordinates.
2. Tested spring convergence and blend continuity during interrupted changes.
3. Compared rendered pixels across six modes and each Light Studio input. Checked reset, keyboard selection, the info dialog and entry to and exit from fullscreen.
4. Skipped the introduction, moved left and right, checked the return to neutral, transitioned to Wireframe and back, and sampled frame timing.
5. Let the introduction finish without input and inspected a frame during the reveal.
6. Emulated touch down, move and release. Checked controls at 320 × 568, 390 × 844, 844 × 390, 768 × 1024, 1024 × 768 and 1280 × 720.
7. Disabled WebGL and verified the photographic fallback. Blocked the fallback image to verify the error message.
8. Blocked mesh loading, checked that loading ended and opened the information dialog.
9. Forced the full geometry selection at 1440 × 900. Captured each mode, including a warm Light Studio setting.
10. Emulated a 375 × 740 touch viewport at device scale factor 3 with motion enabled. Compared the drag response and measured the depleted particle region refilling after release.

Reduced motion was enabled in the static comparison cases. The timed motion, unattended introduction and high-density touch cases used normal motion.

## Visual review and revisions

The neutral portrait was compared with the indoor source crop. Review covered the eyes, jaw, hair, ear contours, both lighting extremes, the mesh, mobile framing and the particle silhouette. Early cubic depth interpolation caused a dark spot beside the nose. Linear interpolation with local smoothing removed that spot. A narrower rim recovered hair detail. Weighting the point budget toward the face made the eyes and mouth clearer. Testing also caught an incorrect dialog target and a clipped phone colour control. Both were fixed before the passing run.

The photographic source contains visible sensor grain. Some edge softness remains around hair and ears. Landmark agreement and rendered pixel changes cannot certify identity or absolute depth. The greatest uncertainty is away from the frontal camera. This is a visual interpretation of the supplied views.

No physical phone, hardware GPU, Safari, Firefox or deployed environment was tested. No benchmark here predicts frame rates on those devices. The standalone web build and browser tests ran locally only.
