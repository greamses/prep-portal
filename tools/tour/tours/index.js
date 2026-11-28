/* Every PrepBot tour, by id (tools/tour/?t=<id>). A tour is a module whose default export is an
   async function of the tour (../tour.js makeTour). */
export const TOURS = [
  { id: "simeq", name: "Simultaneous equations on Algebra Moves", load: () => import("./simeq.js") },
];
