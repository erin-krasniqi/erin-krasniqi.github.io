# erin-krasniqi-site

Personal site. A study adrift beside a black hole. Every object on the desk is
one piece of work; click it and a sheet about it slides in. ER = EPR is on the
blackboard.

Plain HTML, CSS and JavaScript with no build step. The 3D scene uses three.js,
loaded from jsDelivr through the import map in `index.html`.

    python -m http.server 4173

then open http://localhost:4173. It has to be served over HTTP because the
scripts are ES modules.

- `index.html` holds every word on the site. Without JavaScript or WebGL it is a plain document ("List view").
- `js/world.js` is the scene: renderer, lights, camera moves and picking.
- `js/props.js` builds every object from code. There are no model or image files.
- `js/sky.js` is the black hole: a shader that follows each light ray around a Schwarzschild black hole with a thin disk.
- `js/instruments.js` holds one small working instrument per piece of work.
- `js/app.js` connects the scene to the sheets, the labels and the two views.
- `css/site.css` is the whole stylesheet.

To add a piece of work:

1. Add an `<article class="work" id="...">` to `index.html`, with `data-short` (label) and `data-meta` (label's second line).
2. Build an object for it in `js/props.js` with `item('<same id>', ...)` and place it in `buildItems()`.
3. Optionally give it a camera position in `VIEWS` at the top of `js/world.js`.

The telescope and the lamp are not pieces of work. The telescope looks at the
black hole and the lamp switches off.
