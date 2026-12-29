(() => {
  if (customElements.get("simpli-recommendations")) return;
  class Recommendations extends HTMLElement {
    connectedCallback() {
      if (this.loaded || !window.IntersectionObserver) return;
      this.observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            this.observer.disconnect();
            this.loaded = true;
            this.load();
          }
        },
        { rootMargin: "150px" },
      );
      this.observer.observe(this);
    }
    disconnectedCallback() {
      this.observer?.disconnect();
      this.controller?.abort();
    }
    async load() {
      this.controller = new AbortController();
      const timer = setTimeout(() => this.controller.abort(), 1500);
      try {
        const url = new URL(this.dataset.url, location.origin);
        if (url.origin !== location.origin) return;
        const response = await fetch(url, {
          signal: this.controller.signal,
          credentials: "same-origin",
        });
        if (!response.ok) return;
        const { products } = await response.json();
        const list = document.createElement("ul");
        for (const product of products || []) {
          if (!product.available) continue;
          const href = new URL(product.url, location.origin);
          if (href.origin !== location.origin) continue;
          const li = document.createElement("li"),
            link = document.createElement("a");
          link.href = href.href;
          link.textContent = product.title;
          li.append(link);
          list.append(li);
        }
        if (list.children.length && this.isConnected)
          this.replaceChildren(list);
      } catch {
        /* Keep the merchant's server-rendered fallback. */
      } finally {
        clearTimeout(timer);
      }
    }
  }
  customElements.define("simpli-recommendations", Recommendations);
})();
