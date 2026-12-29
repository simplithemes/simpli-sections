(() => {
  function initialize(root) {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";
    const track = root.querySelector(".ss-tc__track");
    if (!track || track.children.length < 2) return;
    let i = 0;
    setInterval(() => {
      i = (i + 1) % track.children.length;
      track.scrollTo({
        left: track.children[i].offsetLeft,
        behavior: "smooth",
      });
    }, Number(root.dataset.autoplaySpeed));
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="testimonials_carousel"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
