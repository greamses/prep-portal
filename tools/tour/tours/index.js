/* Every PrepBot tour, by id (tools/tour/?t=<id>). A tour is a module whose default export is an
   async function of the tour (../tour.js makeTour). */
export const TOURS = [
  { id: "simeq", name: "Simultaneous equations on Algebra Moves", load: () => import("./simeq.js") },
  { id: "graph", name: "Graphing simultaneous equations from a table, on Cartesian Art", load: () => import("./graph.js") },
  { id: "fruit", name: "A fruit system of equations on Fruit Sums", load: () => import("./fruit.js") },
  { id: "farm", name: "Chickens and cows: a word problem on Algebra Moves", load: () => import("./farm.js") },
];
