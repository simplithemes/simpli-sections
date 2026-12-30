(() => {
  function initialize(root) {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";

    const modal = root.querySelector(".ss-sc__modal");
    const open = root.querySelector(".ss-sc__trigger");
    const close = root.querySelector(".ss-sc__close");
    const overlay = root.querySelector(".ss-sc__overlay");

    const show = () => {
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.documentElement.style.overflow = "hidden";
    };

    const hide = () => {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.documentElement.style.overflow = "";
    };

    open.addEventListener("click", show);
    close.addEventListener("click", hide);
    overlay.addEventListener("click", hide);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("is-open")) hide();
    });
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="size_chart_modal"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
