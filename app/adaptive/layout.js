import { look } from "./designs.js";
import { validRule } from "./audience-rules.js";
export const categories = [
  "Premium beauty",
  "Herbal hair care",
  "Minimal skincare",
  "Luxury jewellery",
  "Handmade fashion",
  "Spiritual and wellness",
  "Modern lifestyle",
  "Premium electronics",
  "Single-product D2C",
  "General multi-product D2C",
];
export const sectionTypes = [
  "Hero",
  "Story",
  "Collection",
  "Products",
  "Related products",
  "Complementary products",
  "Announcement",
  "Promotion",
  "Founder story",
  "Product benefits",
  "Ingredients",
  "Usage instructions",
  "Delivery details",
  "FAQ",
  "Comparison",
  "Trust details",
  "Testimonials",
  "Category navigation",
  "Newsletter",
  "Recently viewed",
];
const designs = [
  ["Discover your beauty routine", "Story", "Products", "Collection"],
  ["Explore our hair care rituals", "Products", "Story", "Collection"],
  ["A simpler skincare routine", "Collection", "Story", "Products"],
  ["Discover the collection", "Collection", "Products", "Story"],
  ["Made by hand", "Story", "Collection", "Products"],
  ["For your daily rituals", "Story", "Collection", "Story"],
  ["Objects for everyday living", "Products", "Collection", "Story"],
  ["Explore the details", "Products", "Story", "Products"],
  ["Meet our signature product", "Story", "Products", "Story"],
  ["Find your next favourite", "Collection", "Products", "Collection"],
];
export function template(index) {
  const [title, ...types] = designs[index] || designs[0];
  return {
    version: 1,
    design: index,
    tokens: look(index),
    accent: look(index).accent,
    sections: [
      { type: "Hero", title, body: "", audience: "All visitors", campaign: "" },
      ...types.map((type) => ({
        type,
        title: {
          Story: "Our story",
          Products: "Shop products",
          Collection: "Explore collections",
        }[type],
        body: "",
        audience: "All visitors",
        campaign: "",
      })),
    ],
  };
}
export const audiences = [
  "All visitors",
  "New visitors",
  "Returning visitors",
  "Campaign",
];
export function validateLayout(input) {
  if (
    input?.version !== 1 ||
    !/^#[0-9a-f]{6}$/i.test(input.accent) ||
    !Array.isArray(input.sections) ||
    input.sections.length > 24
  )
    throw Error("Invalid layout or section limit exceeded.");
  const sections = input.sections.map(
    ({
      type,
      title,
      body,
      audience,
      campaign,
      rule,
      handle,
      cta,
      destination,
    }) => {
      if (
        !sectionTypes.includes(type) ||
        !(
          audiences.includes(audience) ||
          (typeof audience === "string" &&
            audience.startsWith("Audience: ") &&
            audience.length <= 50 &&
            validRule(rule))
        ) ||
        typeof title !== "string" ||
        !title.trim() ||
        title.length > 120 ||
        typeof body !== "string" ||
        body.length > 1200 ||
        typeof campaign !== "string" ||
        campaign.length > 100 ||
        (audience === "Campaign" && !campaign.trim())
      )
        throw Error("Check each section title, content and audience.");
      if (
        handle &&
        (typeof handle !== "string" || !/^[a-z0-9-]{1,120}$/.test(handle))
      )
        throw Error("Invalid catalog selection.");
      if (cta && (typeof cta !== "string" || cta.length > 50))
        throw Error("Invalid button label.");
      if (
        destination &&
        (typeof destination !== "string" ||
          !/^\/(?!\/)[a-zA-Z0-9/_?&=%.#-]{0,240}$/.test(destination))
      )
        throw Error("Use a store-relative destination.");
      return {
        ...(handle ? { handle } : {}),
        ...(cta ? { cta } : {}),
        ...(destination ? { destination } : {}),
        ...(audience.startsWith("Audience: ") ? { rule } : {}),
        type,
        title: title.trim(),
        body,
        audience,
        campaign: campaign.trim(),
      };
    },
  );
  const design = input.design ?? 0;
  if (!Number.isInteger(design) || design < 0 || design > 9)
    throw Error("Unknown design.");
  const layout = {
    version: 1,
    design,
    tokens: look(design),
    accent: input.accent,
    sections,
  };
  if (input.experiment) {
    const { treatment } = input.experiment;
    if (
      typeof treatment !== "string" ||
      !treatment.trim() ||
      treatment.length > 120 ||
      !sections.some((s) => s.type === "Hero" && s.audience === "All visitors")
    )
      throw Error(
        "An experiment needs a default hero and a treatment heading.",
      );
    layout.experiment = { treatment: treatment.trim() };
  }
  return layout;
}
