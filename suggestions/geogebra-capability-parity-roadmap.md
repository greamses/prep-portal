# PrepPortal: GeoGebra-level dynamic mathematics roadmap

## Goal

Build the capabilities of GeoGebra Calculator Suite and Classic in PrepPortal's own receipt/sticky-note design system. Treat this as a product-wide roadmap, not a request to copy another product's branding, interface assets or proprietary implementation. The immediate equation-group translation fix is tracked separately in `corrections/cartesian-art-equation-group-translation.md`.

## 1. Shared dynamic mathematics foundation

- Create a common mathematical object/dependency model shared by Graph, Geometry, Algebra Moves, tables and 3D. Named numbers, angles, variables, equations, points, vectors, matrices, functions, relations, lists, shapes and measurements must be referenceable by other objects.
- Recalculate dependent objects when an independent object is edited or dragged. Preserve constraints, mathematical precision, domain conditions, undefined values and the distinction between exact and approximate results.
- Provide accessible object selection/grouping, naming, duplication, deletion, hide/show, labels, styles, custom colours, layers, opacity, construction history, undo/redo and keyboard/touch controls.
- Keep graph, equation and table views synchronized bidirectionally; provide a searchable command palette and context-sensitive hints. Use a shared expression parser and math typesetting, not separate inconsistent parsers.

## 2. First priority: sliders, animation and transformations

- General-purpose linked parameter sliders: number and angle variables, configurable min/max/step, decimal values, direct number editing, draggable slider position. Allow creating a slider for an undefined parameter in a function. Changes re-evaluate every dependent curve, region, point and measurement live.
- Playback: play/pause/resume/replay, step, adjustable speed and direction; once, repeat and ping-pong modes. Multiple sliders can animate together; reset restores starting values. Support tracing a moving point and constructing its locus. Avoid committing undo entries for every animation frame.
- Example: graph y = a(x − h)² + k with three sliders; animate any of a, h or k. Students should see the shape and vertex change while the equation stays editable.
- Transform a single object or group: vector translation (horizontal/vertical values), rotation about a chosen point by arbitrary angle, reflection over a line or point, dilation about a chosen center with signed scale, composition of transformations. Move or retain an original and transform a copy. Show vectors, numerical parameters, and optional source/ghost outlines.
- Support all applicable graph curves, geometric objects and filled regions, including boundary restrictions and internal holes. Keep editable equations and consistent transforms, rather than converting them to point lists. Allow dynamic transform parameters as named sliders.
- Specific acceptance: duplicate the 13-equation R, slide the entire filled copy right 6.35277 units, play the movement, preserve the window and the source letter.

## 3. Advanced graphing and equation art

- Explicit, implicit, parametric, polar and piecewise functions/relations; multivariable expressions, complex numbers, conics, inequalities, restricted domains, discrete points, sequences, tables and vectors. Support named functions and reusable parameters.
- Roots/zeros, intersections, extrema, asymptotes, tangents, normals, intercepts, gradient/slope, distance, length, trace, point on curve, arc length, curvature, signed areas and bounded areas. Show coordinates and exact results when available.
- Graph viewport controls: axis ranges/scales, grid, polar/cartesian axes, pan, zoom, snapping, degrees/radians, multiple views, independent visibility and accessible mobile keyboard.
- Equation region operations: fill, union/add, intersection, subtract/cut, complement with explicit bounds; preserve holes, colour and opacity and update fills when boundaries move. Clear diagnostics for open boundaries, invalid domains and leaks. Verify saving, translating and exporting complex artwork.

## 4. Dynamic 2D geometry and constructions

- Free/dependent points; point on and inside objects; midpoint/center; attach/detach; intersections. Lines, rays, segments, fixed-length segments and vectors; angle bisectors, perpendiculars, parallel lines, perpendicular bisectors, tangents.
- Polygons and regular polygons; circles by various constraints, compass, semicircle, arcs, sectors, ellipses, hyperbolas, parabolas and general conics.
- Measurements: angle (including fixed angles), distance, area, perimeter, slope, coordinates, relationships and dynamic labels. Keep constraints valid under dragging; provide locus/trace and transformations.
- Geometric proofs and relationships: numerical vs exact checking, construction protocol with dependency steps and replay, test constructions for invariant properties as inputs move.
- Custom reusable construction tools composed from existing mathematical operations.

## 5. CAS, algebra and calculus

- Exact symbolic expressions, fractions, radicals, exponents, logarithms, trig and complex arithmetic; simplify, expand, factor, substitute and evaluate. Solve equations, simultaneous systems, inequalities and polynomial roots; exact and numerical modes.
- Vectors/matrices, determinant, inverse, rank, row reduction, eigenvalues/eigenvectors, systems, linear transformations and dot/cross products. Integrate existing Algebra Moves where it already provides student-led steps instead of duplicating it.
- Limits, derivatives, higher derivatives, integrals (definite/indefinite), numerical integration, Taylor series, differential equations, vector fields, optimization and sequences/series. Link results to the actual graph; preserve constants of integration and domain caveats.
- Provide pedagogical step-by-step mode separately from instant CAS evaluation, support exam-appropriate restrictions and distinguish exact from approximate results.

## 6. Probability, statistics and spreadsheet

- Dynamic tables/spreadsheet formulas with relative and absolute references, linked cell ranges, data import/export (CSV), editable lists and datasets, table of values driven by function parameters.
- Descriptive statistics (central tendency, dispersion, quartiles, correlation), frequency tables, histograms, bar/box/scatter plots, regression and residuals; reusable samples and models.
- Discrete and continuous distributions, including binomial and normal; density/mass and cumulative functions; probability region selection and quantiles. Support random sampling, simulations, confidence intervals and hypothesis tests with clear assumptions.
- Link graphs, tables and statistics. Test that changing a spreadsheet value updates its plotted point, fitted model and measures.

## 7. Dynamic 3D mathematics

- 3D Cartesian points/vectors/lines/rays/planes, projections, perpendicular/parallel relationships, intersections, distances and angles. Rotate/pan/zoom a 3D scene with mouse or touch.
- Construct spheres, cylinders, cones, prisms, pyramids, polyhedra, nets and cross-sections; calculate surface area and volume; graph surfaces, implicit/parametric curves, functions of two variables and multivariable regions.
- Manipulate and animate 3D constructions and transformations about specified axes, planes and centers; link 2D, algebra and 3D representations. Provide sensible performance limits on entry-level mobile devices, with accessible fallback visuals where needed.

## 8. Classroom, authoring and interoperability

- Author interactive worksheets with instructions, rich text, images, graphs, construction stages, input boxes, checkboxes, buttons, conditional visibility and dynamic colours. Add an authoring mode with reusable templates and safe, sandboxed event actions/commands.
- Teacher tools: tasks, hints, answer validation with equivalent mathematical expressions, construction checks, guided replay, student work saving, and restricted-tool exam mode. Don't claim device lockdown unless verified.
- Save/reopen the full dependency graph, sliders, animations, equation groups, fills and construction history. Share with permission controls; export graphics, print, and where practical vector/animated output and numerical data. Consider documented interoperable formats and licensing before importing GeoGebra files or embedding external software.
- Consistent responsive interface for desktop and mobile. Preserve the current PrepPortal visual identity. Provide basic tools by default and organized advanced palettes, not a crowded reproduction of another application's toolbar.

## Delivery / parity tracking

Use the official reference inventories below to create a feature matrix: each applicable tool and command, supported/partial/missing status, planned location in PrepPortal, dependencies, and browser acceptance tests on desktop and Android. Start with the shared dependency model, sliders/animation/transformation and 2D graphing; then expand through geometry, CAS/calculus, data/probability, 3D and authoring. Reuse existing PrepPortal work after auditing it. Do not mark the roadmap complete based on labels or screenshots alone; verify representative workflows end-to-end and maintain regression tests.

## Official reference inventory

- [GeoGebra Calculator Suite overview](https://help.geogebra.org/hc/en-us/articles/8379325433629-Calculator-Suite)
- [Comparison of GeoGebra Math Apps](https://help.geogebra.org/hc/en-us/articles/10448452419613-Comparison-of-GeoGebra-Math-Apps)
- [Tools manual](https://geogebra.github.io/docs/manual/en/Tools/)
- [Commands manual](https://geogebra.github.io/docs/manual/en/Commands/)
- [Slider tool](https://geogebra.github.io/docs/manual/en/tools/Slider/)
- [Animation](https://geogebra.github.io/docs/manual/en/Animation/)
- [Scripting](https://geogebra.github.io/docs/manual/en/Scripting/)
