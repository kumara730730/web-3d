# PRESENCE

A single-screen photographic portrait that responds to the viewer. Move left and watch the light cross the brow. Change to Wireframe to see the relief that carries the photograph, or brush the same face apart in Particles.

This is a private, standalone Vite project. It runs locally with its processed assets. The original camera files and model weights stay outside the published site. No deployment has been made.

## Run locally

Use Node.js 22.12+ or Node.js 24 and npm. From a machine with access to this repository, run

```sh
git clone https://github.com/kumara730730/web-3d.git
cd web-3d
npm ci
npm run dev
```

Open the local URL printed by Vite. For a production build and a local check, run

```sh
npm run build
npm run preview
```

The static output is in `dist/`. Serve it over HTTP at the site root. Python, hosted APIs, camera access and runtime model downloads are unnecessary for visitors.

## Explore

The reveal lasts 3.85 seconds after assets are ready. Choose **Skip intro** or press **Escape** to go straight to the portrait. Move the mouse, drag on the canvas or use the arrow keys. On release or after a short mouse pause, the portrait settles back. **R** resets the view and studio lighting while keeping the selected mode. The information button explains the work. Fullscreen appears where the browser supports it.

| Key | Study | What changes |
| --- | --- | --- |
| 1 | Reality | The original facial texture follows the relief. A moving key light, soft fill and a cooler rim respond to the view. |
| 2 | Digital Sculpture | A monochrome material combines surface normals and photographic detail. |
| 3 | Wireframe | The shader outlines the triangles that actually carry the texture. |
| 4 | Particles | Points sampled on those triangles move away from the pointer and return as its trail decays. |
| 5 | Depth | A dark-to-light scale shows interpolated vertex depth with subtle normal shading. Brighter areas project forward. |
| 6 | Light Studio | Change the direction, intensity and colour of the key light. Move vertically to shift its elevation. |

Reduced motion skips the introduction, holds the pose still, disables automatic particle drift and switches materials immediately. Lighting and direct particle interaction remain available. A device without WebGL 2 receives a still portrait. Failed asset loads, a lost graphics context or a startup timeout activate the same fallback, with text if even the still cannot load.

## How the likeness is preserved

The source views are close to frontal. Their limited separation, expression changes and different lighting make an accurate free-orbit scan impractical. The result is a **limited-angle 2.5D reconstruction**. It has a triangle surface with actual height variation and a perspective projection. Orbiting behind the head would expose regions the camera never saw.

The clearest full-resolution indoor frame supplies the colour. MediaPipe Face Landmarker measurements from three views constrain facial relief. Depth Anything V2 Small supplies broader shape for the hair, ears, neck and clothing. A capture-specific matte recovers the silhouette. Depth gradients drive relighting. The browser reprojects the surface through a virtual camera, with yaw limited to about 7.2° and pitch to 4.5°. A small masked texture offset suggests gaze within the photographed eyes.

The main mesh has **13,500 vertices and 26,503 triangles**. The compact version has **5,256 vertices and 10,291 triangles**. The compact path also reduces texture resolution and particle count. Frame timing adjusts render resolution. Only the selected point mode allocates the particle cloud on first use.

## Privacy and limits

- The processed colour textures and mesh still identify the sitter. Anyone who can access a running copy can download the assets. Keep the repository and any future hosting private unless the sitter approves wider distribution.
- There is no face synthesis, webcam stream, analytics, audio, gyroscope or server component. Fonts are served locally.
- Depth is relative. The sides, eyelashes, hair strands and occluded areas are approximate. The light model retains some illumination from the source and approximates self-shadowing. It cannot recover physically exact skin reflectance. Gaze is a small visual cue, without eye anatomy or expression animation.
- The matte and camera calibration are specific to these captures. Replacing the photos needs a new fit and silhouette review.

See [Code instructions](CODE_INSTRUCTIONS.md) for the processing recipe, file format, implementation choices and testing commands. [Verification](VERIFICATION.md) records what was run and hardware limitations.

## Future Vercel setup

No Vercel project or deployment is provisioned here. If publication is authorised later, import this repository with the **Vite** preset, project root `.`, Node.js 24, install command `npm ci`, build command `npm run build` and output directory `dist`. No environment variables or build-time models are needed. Check visitor access and deployment protection before making the identifiable assets available. Vercel can create a deployment as soon as a repository is imported.

## Credits

The interaction and cinematic pacing take inspiration from [Lando Norris's site](https://landonorris.com/). This project uses original UI, graphics and shaders. No assets from that site are included. Runtime dependencies include [Three.js](https://threejs.org/), Manrope and IBM Plex Mono. Distribution notices are under [public/licenses](public/licenses/). Those licenses cover their respective dependencies. They grant no rights to the sitter's likeness.
