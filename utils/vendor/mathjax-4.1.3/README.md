MathJax 4.1.3 and its fonts, unchanged, from the npm packages `mathjax` and `@mathjax/*` (Apache License 2.0, see LICENSE).
Only what Prep Portal uses: `tex-chtml.js` and `tex-mml-chtml.js`, the TeX extensions they fetch when a formula asks for one,
the fonts, and the parts for screen readers (English and Nemeth braille).

A page must say where the fonts are, or they are fetched from outside:

    loader: { paths: { fonts: "/utils/vendor/mathjax-4.1.3/fonts" } }

The folder is named after its version and is kept by browsers for a year, so never change a file in it.
A newer MathJax goes in a new folder, and the pages point to that one.
