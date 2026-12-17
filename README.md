# Erin Krasniqi

A personal site for my research, projects and interactive study. The site uses static HTML, CSS and JavaScript with no build step.

## Run locally

Start a static HTTP server in this directory. With Python installed, run

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Open [the home page](http://127.0.0.1:4173/). The browser needs HTTP to load the JavaScript modules. This directory can also be served as a GitHub Pages site.

## Explore

- Drag the black hole, tap it to change viewpoint, or use the tilt slider. Click the number to return to 10°. The sidebar’s **Lights off** option switches from ink to colour. On a narrow screen, use the half-dark circle at the top right. The choice is stored in this browser when storage is available.
- [Research](http://127.0.0.1:4173/#work) lists the preprints. Click the title for versions and BibTeX or Interactive notes for an experiment. Each article has a direct link, for instance [the five-qubit paper](http://127.0.0.1:4173/#magic). Escape goes back to the preceding section or article.
- [Projects](http://127.0.0.1:4173/#projects) includes the simulations, the drawing made with three rotating arms, and open-source contributions. Drag the Lorenz attractor or press the arrow keys. **Run twice** compares two trajectories with an initial difference of 0.000001 in x. Home resets the camera.
- In [the 3D study](http://127.0.0.1:4173/#study), drag to look around and use the wheel or pinch to zoom. Select an object for its project. Use **Labels** on desktop or **Objects** on phones to find items.
- [The telescope](http://127.0.0.1:4173/#telescope) traces rays in a Schwarzschild model with a thin disk. The slider moves from 1° above the disk to 90° face-on.

Only the study needs WebGL 2. Without JavaScript the papers and project articles are readable as a continuous document.

## Adding a preprint

1. Create `preprints/short-name/` and put the finished paper there as `v1.pdf`. Use a permanent lowercase slug with hyphens.
2. Add a paper to the `papers` array in `preprints/catalog.json`. Only these fields are required.

```json
{
  "slug": "short-name",
  "authors": ["Erin Krasniqi"],
  "versions": [
    { "date": "2026-12-17", "title": "Paper title", "summary": "A plain-language summary." }
  ]
}
```

3. Run `node tools/preprints.mjs` from this directory. It checks each PDF and builds static paper pages, the research list, citation metadata and BibTeX. Preview at `/preprints/short-name/`. No uploads, DOI or external service are involved. The public URLs in the metadata use the catalog’s `baseURL`, set to the repository’s GitHub Pages address. Change it if you use another domain.
4. For revisions, keep every old PDF and version entry. Add `v2.pdf` and append the corresponding record, then run the same command. Version numbers follow array order. To publish, include the updated root HTML and the entire preprints directory with the site. Keep private drafts outside the site.

## Editing

- `index.html` holds the articles, profile and contact links. Keep IDs stable for shared links. The preprint rows between the marker comments are generated.
- `js/disk.js` traces null geodesics in Schwarzschild spacetime and draws up to three disk crossings, stopping at the first intersection with the opaque disk. The viewing angle is measured from the disk plane. The brightness, grain and colours are illustrative. For the underlying geometry see [Luminet (1979)](https://is.muni.cz/el/sci/jaro2019/F9145/um/luminet_1979.pdf).
- `js/lights.js` applies the saved theme in the main document and on the generated preprint pages.
- `js/app.js` handles navigation, browser history, the reader and loading the study. In the study, the same articles open beside the desk and the left and right arrow keys move between them. `js/lorenz.js` integrates and projects the Lorenz system. `js/pattern.js` animates curves on a canvas.
- `js/instruments.js` mounts experiments on first use. The open-source article can refresh its dated totals from GitHub. It keeps the printed figures if the API is unavailable or the result is incomplete.
- `js/study.js`, `js/world.js`, `js/props.js` and `js/sky.js` handle the study, objects and sky shader. For a new object, use its article ID in `buildItems()` and add a camera position in `VIEWS`.
- `css/site.css`, `css/reader.css` and `css/study.css` style the homepage, articles and study.

## Assets

The picture in `assets/art/desk.webp` is a frame rendered by the 3D study. Fontsource Latin subsets and font licenses are in `assets/fonts/`. The three.js ES module, two add-ons and MIT license are in `js/vendor/three/`. All assets are served locally.
