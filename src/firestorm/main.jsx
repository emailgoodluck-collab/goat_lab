import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig, motion, stagger, useAnimate, useReducedMotion } from "framer-motion";

function AnimatedRoute({ html, route }) {
  const [scope, animate] = useAnimate();
  const reduceMotion = useReducedMotion();
  const animateRef = React.useRef(animate);
  animateRef.current = animate;

  useEffect(() => {
    if (reduceMotion || !scope.current) return;

    const surfaces = scope.current.querySelectorAll(
      ".hub-card, .draft-card, .route-panel, .pitch-board, .starting-selection__player, .gdf-forum__surface, .gdf-forum__post",
    );
    if (!surfaces.length) return;

    void animateRef.current(
      surfaces,
      { opacity: [0, 1], y: [14, 0], scale: [0.985, 1] },
      { duration: 0.34, delay: stagger(0.045), ease: [0.22, 1, 0.36, 1] },
    );
  }, [reduceMotion, route]);

  return React.createElement(motion.div, {
    ref: scope,
    className: "route-motion",
    initial: { opacity: 0, y: 14, filter: "blur(4px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { duration: reduceMotion ? 0 : 0.26, ease: "easeOut" },
    dangerouslySetInnerHTML: { __html: html },
  });
}

let routeContainer = null;
let routeRoot = null;

window.renderFantasyRoute = (container, html, route) => {
  if (routeContainer !== container) {
    routeRoot?.unmount();
    routeContainer = container;
    routeRoot = createRoot(container);
  }

  routeRoot.render(
    React.createElement(MotionConfig, { reducedMotion: "user" },
      React.createElement(AnimatedRoute, { key: route, html, route }),
    ),
  );
};

await import("../../public/firestorm/app.js");
