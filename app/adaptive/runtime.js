import { evaluate, assignVariant } from "./audience-rules.js";
(() => {
  if (customElements.get("simpli-adaptive-page")) return;
  const sessionKey = "simpli:visit";
  const visitorKey = "simpli:seen";
  function signals() {
    try {
      if (!window.Shopify?.customerPrivacy?.preferencesProcessingAllowed())
        return {};
      let visit = sessionStorage.getItem(sessionKey);
      if (!visit) {
        visit = localStorage.getItem(visitorKey)
          ? "Returning visitors"
          : "New visitors";
        sessionStorage.setItem(sessionKey, visit);
        localStorage.setItem(visitorKey, "1");
      }
      return {
        visit,
        campaign: new URLSearchParams(location.search).get("utm_campaign"),
      };
    } catch {
      return {};
    }
  }
  class VisitContext extends HTMLElement {
    record = () => {
      try {
        if (!window.Shopify?.customerPrivacy) return;
        if (!window.Shopify.customerPrivacy.preferencesProcessingAllowed()) {
          localStorage.removeItem("simpli:recent-products");
          sessionStorage.removeItem("simpli:product-views");
          localStorage.removeItem(visitorKey);
          sessionStorage.removeItem(sessionKey);
          localStorage.removeItem("simpli:experiment-seed");
          this.seen = false;
          return;
        }
        const handle = this.dataset.product;
        signals();
        if (this.seen || !handle) return;
        const history = JSON.parse(
          localStorage.getItem("simpli:recent-products") || "[]",
        );
        const now = Date.now(),
          filtered = Array.isArray(history)
            ? history.filter(
                (i) => i.handle !== handle && i.at > now - 30 * 86400000,
              )
            : [];
        localStorage.setItem(
          "simpli:recent-products",
          JSON.stringify([{ handle, at: now }, ...filtered].slice(0, 12)),
        );
        sessionStorage.setItem(
          "simpli:product-views",
          String(
            1 + Number(sessionStorage.getItem("simpli:product-views") || 0),
          ),
        );
        this.seen = true;
      } catch {
        /* storage unavailable */
      }
    };
    connectedCallback() {
      this.record();
      document.addEventListener("visitorConsentCollected", this.record);
      window.Shopify?.loadFeatures?.(
        [{ name: "consent-tracking-api", version: "0.1" }],
        (err) => {
          if (!err && this.isConnected) this.record();
        },
      );
    }
    disconnectedCallback() {
      document.removeEventListener("visitorConsentCollected", this.record);
    }
  }
  customElements.define("simpli-visit-context", VisitContext);
  class AdaptivePage extends HTMLElement {
    refresh = () => {
      const { visit, campaign } = signals();
      const experiment = this.dataset?.experiment;
      if (experiment) {
        const hero = this.querySelector(
          '[data-kind="Hero"][data-audience="All visitors"] h2',
        );
        if (hero) {
          this.controlHeading ??= hero.textContent;
          this.variant = null;
          try {
            if (
              visit &&
              window.Shopify.customerPrivacy.analyticsProcessingAllowed()
            ) {
              let seed = localStorage.getItem("simpli:experiment-seed");
              if (!seed) {
                seed = crypto.randomUUID();
                localStorage.setItem("simpli:experiment-seed", seed);
              }
              this.variant = assignVariant(seed, experiment);
            } else {
              localStorage.removeItem("simpli:experiment-seed");
            }
          } catch {
            this.variant = null;
          }
          hero.textContent =
            this.variant === "treatment"
              ? this.dataset.treatment
              : this.controlHeading;
        }
      }
      const heroes = [];
      for (const panel of this.querySelectorAll("[data-audience]")) {
        const target = panel.dataset.audience;
        let custom = false;
        if (visit && target.startsWith("Audience: ")) {
          try {
            const params = new URLSearchParams(location.search);
            const signals = {
              visit,
              campaign,
              views: Number(
                sessionStorage.getItem("simpli:product-views") || 0,
              ),
              source: params.get("utm_source"),
              medium: params.get("utm_medium"),
              device: matchMedia("(max-width: 749px)").matches
                ? "mobile"
                : "desktop",
              language: navigator.language,
              product: this.dataset.product,
              referrer: document.referrer
                ? new URL(document.referrer).hostname
                : null,
            };
            custom = evaluate(JSON.parse(panel.dataset.rule), signals);
          } catch {
            custom = false;
          }
        }
        panel.hidden = !(
          custom ||
          target === "All visitors" ||
          target === visit ||
          (target === "Campaign" &&
            campaign &&
            campaign === panel.dataset.campaign)
        );
        if (!panel.hidden && panel.dataset.kind === "Hero") heroes.push(panel);
      }
      const priority = (p) =>
        p.dataset.audience === "Campaign"
          ? 3
          : p.dataset.audience.startsWith("Audience: ")
            ? 2
            : p.dataset.audience === "All visitors"
              ? 0
              : 1;
      const winner = heroes.reduce(
        (a, b) => (!a || priority(b) > priority(a) ? b : a),
        null,
      );
      for (const hero of heroes) hero.hidden = hero !== winner;
    };
    observePending() {
      if (!this.observer) return;
      this.observer.disconnect();
      for (const panel of this.querySelectorAll("[data-audience]")) {
        if (!this.reported.has(panel)) this.observer.observe(panel);
      }
    }
    reported = new WeakSet();
    onConsent = () => {
      if (
        window.Shopify?.customerPrivacy &&
        !window.Shopify.customerPrivacy.preferencesProcessingAllowed()
      ) {
        try {
          sessionStorage.removeItem(sessionKey);
          localStorage.removeItem(visitorKey);
        } catch {
          /* storage unavailable */
        }
      }
      if (!window.Shopify?.customerPrivacy?.analyticsProcessingAllowed?.()) {
        try {
          localStorage.removeItem("simpli:experiment-seed");
        } catch {
          /* storage unavailable */
        }
      }
      this.refresh();
      this.observePending();
    };
    connectedCallback() {
      if (typeof IntersectionObserver !== "undefined") {
        this.observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (
                !entry.isIntersecting ||
                entry.intersectionRatio < 0.25 ||
                entry.target.hidden
              )
                continue;
              if (
                !window.Shopify?.customerPrivacy?.analyticsProcessingAllowed?.()
              )
                continue;
              const published = window.Shopify?.analytics?.publish?.(
                "simpli:experience_impression",
                {
                  placement: this.dataset.placement,
                  experiment:
                    this.variant &&
                    entry.target ===
                      this.querySelector(
                        '[data-kind="Hero"][data-audience="All visitors"]',
                      )
                      ? this.dataset.experiment
                      : null,
                  variant: this.variant,
                },
              );
              if (published) {
                Promise.resolve(published).catch(() => {});
                this.reported.add(entry.target);
                this.observer.unobserve(entry.target);
              }
            }
          },
          { threshold: 0.25 },
        );
        this.observePending();
      }
      this.refresh();
      document.addEventListener("visitorConsentCollected", this.onConsent);
      window.Shopify?.loadFeatures?.(
        [{ name: "consent-tracking-api", version: "0.1" }],
        (err) => {
          if (!err && this.isConnected) this.onConsent();
        },
      );
    }
    disconnectedCallback() {
      this.observer?.disconnect();
      document.removeEventListener("visitorConsentCollected", this.onConsent);
    }
  }
  customElements.define("simpli-adaptive-page", AdaptivePage);
})();
