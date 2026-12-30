(() => {
  function initialize(section) {
    if (!section) return;

    const input = section.querySelector("input");
    const button = section.querySelector("button");
    const result = section.querySelector(".ss-pin__result");

    button.addEventListener("click", function () {
      const value = input.value.trim();

      if (value.length < 4) {
        result.textContent = section.dataset.errorText;
        return;
      }

      result.textContent = section.dataset.successText.replace("[pin]", value);
    });
  }
  function mount(container) {
    container
      .querySelectorAll('[data-simpli-module="pincode_checker"]')
      .forEach(initialize);
  }
  mount(document);
  document.addEventListener("shopify:section:load", (event) =>
    mount(event.target),
  );
})();
