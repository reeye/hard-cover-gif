# Separate development and production Pages sites

The production site is published from version tags in `hard-cover-gif`, while pushes to `main` publish previews to the separate `hard-cover-gif-int` repository. GitHub Pages provides one live site per repository, so a second repository gives development and production distinct URLs; both repositories are public to use GitHub Pages without relying on paid private-repository support. The development workflow uses a write-scoped SSH deploy key because each Actions `GITHUB_TOKEN` is limited to its own repository.
