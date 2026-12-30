(() => {
  function initialize(root) {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";

    const cards = root.querySelectorAll(".ss-pack__card");
    const btn = root.querySelector(".ss-pack__btn");

    cards.forEach((card) => {
      card.addEventListener("click", () => {
        cards.forEach((c) => c.classList.remove("is-active"));
        card.classList.add("is-active");
      });
    });

    btn.addEventListener("click", async () => {
      const selected = root.querySelector("input:checked");
      const variantId = btn.dataset.variant;
      const qty = selected ? Number(selected.dataset.qty || 1) : 1;

      btn.disabled = true;

      try {
        await fetch((window.Shopify?.routes?.root || "/") + "cart/add.js", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ id: variantId, quantity: qty }),
        });

        document.dispatchEvent(new CustomEvent("cart:refresh"));
        document.dispatchEvent(new CustomEvent("cart:open"));
        btn.textContent = root.dataset.addedText;
        setTimeout(() => (btn.textContent = root.dataset.buttonText), 1600);
      } catch (e) {
        btn.textContent = "Try again";
      }

      btn.disabled = false;
    });
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="pack_selector"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
