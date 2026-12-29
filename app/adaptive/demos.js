import { template } from "./layout.js";
export const demoNames = [
  "Hair care · rosemary",
  "Spiritual products · prosperity",
  "Handmade jewellery · bangles",
];
export function makeDemo(index, products = []) {
  const setting = [
    {
      theme: 1,
      campaign: "rosemary",
      hero: "Explore rosemary hair care",
      returning: "Continue your hair care routine",
      match: /rosemary|hair/i,
    },
    {
      theme: 5,
      campaign: "prosperity-combo",
      hero: "Discover the Prosperity Combo",
      returning: "Revisit your favourites",
      match: /prosperity|spiritual/i,
    },
    {
      theme: 4,
      campaign: "bangles",
      hero: "Explore the bangle collection",
      returning: "Discover complementary jewellery",
      match: /bangle|jewellery/i,
    },
  ][index];
  if (!setting) throw Error("Unknown example.");
  const layout = template(setting.theme);
  const product = products.find((p) => setting.match.test(p.title));
  const hero = layout.sections[0];
  layout.sections = [
    { ...hero, title: "Welcome to our collection" },
    { ...hero, audience: "Returning visitors", title: setting.returning },
    {
      ...hero,
      audience: "Campaign",
      campaign: setting.campaign,
      title: setting.hero,
      ...(product ? { handle: product.handle } : {}),
    },
    {
      ...hero,
      type: "Founder story",
      audience: "New visitors",
      title: "Meet the founder",
    },
    {
      ...hero,
      type: "Products",
      title: "Explore products",
      ...(product ? { handle: product.handle } : {}),
    },
    {
      ...hero,
      type: "Recently viewed",
      audience: "Returning visitors",
      title: "Recently viewed",
    },
    { ...hero, type: "Collection", title: "Browse collections" },
  ];
  return layout;
}
