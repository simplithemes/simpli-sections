(() => {
  function initialize(root) {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";

    const checks = root.querySelectorAll('input[type="checkbox"]');
    const total = root.querySelector(".ss-fbt__total");
    const btn = root.querySelector(".ss-fbt__btn");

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

    function update() {
      let sum = 0;
      checks.forEach((c) => {
        if (c.checked) sum += Number(c.dataset.price || 0);
      });
      total.textContent = money(sum);
    }

    checks.forEach((c) => c.addEventListener("change", update));
    update();

    btn.addEventListener("click", async () => {
      const items = [...checks]
        .filter((c) => c.checked)
        .map((c) => ({
          id: Number(c.dataset.id),
          quantity: 1,
        }));

      if (!items.length) return;

      btn.disabled = true;

      try {
        await fetch((window.Shopify?.routes?.root || "/") + "cart/add.js", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ items }),
        });

        document.dispatchEvent(new CustomEvent("cart:refresh"));
        document.dispatchEvent(new CustomEvent("cart:open"));

        btn.textContent = root.dataset.addedText;

        setTimeout(() => {
          btn.textContent = root.dataset.buttonText;
        }, 1600);
      } catch (e) {
        btn.textContent = "Try again";
      }

      btn.disabled = false;
    });
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="frequently_bought_together"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
