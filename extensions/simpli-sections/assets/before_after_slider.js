(() => {
  function initialize(root) {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";

    const box = root.querySelector(".ss-ba__box");
    const range = root.querySelector(".ss-ba__range");

    if (!box || !range) return;

    range.addEventListener("input", () => {
      box.style.setProperty("--pos", range.value + "%");
    });
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="before_after_slider"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
