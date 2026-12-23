const mounted = new Map<Element, () => void>();
let observer: MutationObserver | undefined;

function watchRemoval(root: Element, stop: () => void) {
  if (!root.isConnected) return;
  mounted.set(root, stop);
  observer ??= new MutationObserver(() => {
    for (const [element, dispose] of mounted)
      if (!element.isConnected) dispose();
  });
  observer.observe(root.ownerDocument, { childList: true, subtree: true });
}

export function effectMotion(root: Element, onStop?: () => void, speed = 1) {
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const animations = new Set<Animation>();
  let timer: number | undefined;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(timer);
    media.removeEventListener("change", updateMotion);
    for (const animation of animations) animation.cancel();
    animations.clear();
    mounted.delete(root);
    if (!mounted.size) {
      observer?.disconnect();
      observer = undefined;
    }
    root.remove();
    onStop?.();
  };
  const updateMotion = () => {
    if (media.matches) {
      for (const animation of animations) animation.cancel();
      animations.clear();
    }
  };
  media.addEventListener("change", updateMotion);
  watchRemoval(root, stop);

  return {
    root,
    get active() {
      return !stopped && root.isConnected;
    },
    get reduced() {
      return media.matches;
    },
    stop,
    expire(ms: number) {
      window.clearTimeout(timer);
      timer = window.setTimeout(stop, ms / speed);
    },
    play(
      element: Element,
      frames: Keyframe[],
      options: number | KeyframeAnimationOptions,
    ) {
      if (!this.active || !element.animate) return;
      const animation = element.animate(frames, options);
      animation.playbackRate = speed;
      animations.add(animation);
      const forget = () => animations.delete(animation);
      const retain =
        typeof options === "object" &&
        (options.fill === "forwards" || options.fill === "both");
      void animation.finished.then(retain ? undefined : forget, forget);
      return animation;
    },
    fade(ms = 180) {
      this.play(
        root,
        [
          { opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { opacity: 1, offset: 0.65 },
          { opacity: 0 },
        ],
        { duration: ms, fill: "both" },
      );
      this.expire(ms);
    },
  };
}

export function orbitFrames(
  x: number,
  y: number,
  phase: number,
  reverse = false,
) {
  return Array.from({ length: 17 }, (_, index) => {
    const angle = phase + ((reverse ? -1 : 1) * index * Math.PI) / 8;
    const dx = Math.cos(angle) * x;
    const dy = Math.sin(angle) * y;
    return {
      transform: `translate(${dx}px, ${dy}px) scale(${dy < 0 ? 0.8 : 1})`,
    };
  });
}
