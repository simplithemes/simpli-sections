(() => {
  function initialize(root) {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";

    const goal = Number(root.dataset.goal);
    const msg = root.querySelector(".ss-cg__msg");
    const fill = root.querySelector(".ss-cg__bar span");
    const btn = root.querySelector("button[data-id]");

    const money = (cents) => {
      try {
        return new Intl.NumberFormat(undefined, {
          style: "currency",
          currency: root.dataset.isoCode,
        }).format(cents / 100);
      } catch (e) {
        return (cents / 100).toFixed(2);
      }
    };

    async function update() {
      try {
        const cart = await fetch(
          (window.Shopify?.routes?.root || "/") + "cart.js",
        ).then((r) => r.json());
        const left = Math.max(goal - cart.total_price, 0);
        const progress = Math.min((cart.total_price / goal) * 100, 100);

        fill.style.width = progress + "%";

        msg.textContent =
          left > 0
            ? money(left) + " away from " + root.dataset.rewardText
            : root.dataset.successText;
      } catch {
        /* Keep the current cart state if the request fails. */
      }
    }

    if (btn) {
      btn.addEventListener("click", async () => {
        btn.disabled = true;

        try {
          await fetch((window.Shopify?.routes?.root || "/") + "cart/add.js", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              id: Number(btn.dataset.id),
              quantity: 1,
            }),
          });

          document.dispatchEvent(new CustomEvent("cart:refresh"));
          document.dispatchEvent(new CustomEvent("cart:open"));

          await update();

          btn.textContent = root.dataset.addedText;

          setTimeout(() => {
            btn.textContent = root.dataset.buttonText;
          }, 1400);
        } catch (e) {
          btn.textContent = "Try again";
        }

        btn.disabled = false;
      });
    }

    document.addEventListener("cart:refresh", update);
    update();
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="smart_cart_goal_upsell"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
