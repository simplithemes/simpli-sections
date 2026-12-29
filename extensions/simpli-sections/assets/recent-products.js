(() => {
  if (customElements.get("simpli-recent-products")) return;
  const key = "simpli:recent-products";
  function allowed() {
    return !!window.Shopify?.customerPrivacy?.preferencesProcessingAllowed?.();
  }
  class RecentProducts extends HTMLElement {
    async refresh() {
      this.controller?.abort();
      this.replaceChildren();
      if (!allowed()) return;
      let history;
      try {
        history = JSON.parse(localStorage.getItem(key) || "[]");
      } catch {
        return;
      }
      if (!Array.isArray(history)) return;
      this.controller = new AbortController();
      const signal = this.controller.signal,
        timer = setTimeout(() => this.controller?.abort(), 1800);
      try {
        const root = window.Shopify?.routes?.root || "/";
        const products = await Promise.all(
          history
            .filter(
              (i) =>
                i.at > Date.now() - 30 * 86400000 &&
                /^[a-z0-9-]+$/.test(i.handle) &&
                i.handle !== this.dataset.current,
            )
            .slice(0, 4)
            .map(async (i) => {
              try {
                const url = root + "products/" + i.handle;
                const response = await fetch(url + ".js", { signal });
                if (!response.ok) return null;
                const product = await response.json();
                return product.available ? { url, title: product.title } : null;
              } catch {
                return null;
              }
            }),
        );
        if (signal.aborted || !allowed() || !this.isConnected) return;
        const list = document.createElement("ul");
        for (const item of products.filter(Boolean)) {
          const li = document.createElement("li"),
            a = document.createElement("a");
          a.href = item.url;
          a.textContent = item.title;
          li.append(a);
          list.append(li);
        }
        if (list.children.length) this.append(list);
      } finally {
        clearTimeout(timer);
      }
    }
    onConsent = () => this.refresh();
    connectedCallback() {
      this.refresh();
      document.addEventListener("visitorConsentCollected", this.onConsent);
      window.Shopify?.loadFeatures?.(
        [{ name: "consent-tracking-api", version: "0.1" }],
        (err) => {
          if (!err && this.isConnected) this.refresh();
        },
      );
    }
    disconnectedCallback() {
      this.controller?.abort();
      document.removeEventListener("visitorConsentCollected", this.onConsent);
    }
  }
  customElements.define("simpli-recent-products", RecentProducts);
})();
