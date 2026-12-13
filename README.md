# Hard Cover GIF

Create barrier-grid animations from still images or animated GIFs. The app is a static browser tool: selected images are decoded, framed, interlaced, and exported locally; no image data is sent to a server.

## Try it

- [Production site](https://reeye.github.io/hard-cover-gif/)
- [Development preview](https://reeye.github.io/hard-cover-gif-int/)

Pushes to `main` publish the development preview; version tags (`v*`) publish the production site. Both workflows deploy the static files in `site/`.

## Use

Open `site/index.html` from a static web server or the published Pages site. Choose 2–4 PNG, JPEG, or WebP images, or one animated GIF; set their order, movement, barrier pattern, pixel slice width, linear travel cycles, and radial density; then preview and download the composite and overlay PNGs. The composite print width is fixed at 150 mm, and a built-in example is available to try the finished workflow.

The downloads include print-resolution metadata. Print at actual size / 100% rather than using “fit to page”; use the same scale for both images and align the overlay's center with the composite.

## Test

Node.js 22 or later is used by the GitHub Actions checks. Run the dependency-free test suite with:

```sh
npm test
```

## Project documentation

- [Product goal and acceptance criteria](docs/product/product-goal.md)
- [Decision: separate development and production sites](docs/adr/0001-separate-development-and-production-pages-sites.md)
- [Radial spiral and ring geometries](docs/adr/0003-radial-spiral-and-ring-geometries.md)
