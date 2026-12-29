(() => {
  function initialize(root) {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";

    const videos = root.querySelectorAll("video");

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.play().catch(() => {});
          } else {
            entry.target.pause();
          }
        });
      },
      { threshold: 0.6 },
    );

    videos.forEach((v) => io.observe(v));
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="video_carousel"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
