(() => {
  function initialize(root) {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";

    const btn = root.querySelector(".ss-sticky__btn");
    const select = root.querySelector(".ss-sticky__variant");

    window.addEventListener(
      "scroll",
      () => {
        root.classList.toggle(
          "is-visible",
          window.scrollY > Number(root.dataset.showAfter),
        );
      },
      { passive: true },
    );

    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        await fetch((window.Shopify?.routes?.root || "/") + "cart/add.js", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ id: Number(select.value), quantity: 1 }),
        });
        document.dispatchEvent(new CustomEvent("cart:refresh"));
        document.dispatchEvent(new CustomEvent("cart:open"));
        btn.textContent = root.dataset.addedText;
        setTimeout(() => (btn.textContent = root.dataset.buttonText), 1400);
      } catch (e) {
        btn.textContent = "Try again";
      }
      btn.disabled = false;
    });
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="sticky_add_to_cart"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
