/**
 * SNOW360 Style Studio V5 catalog.
 * Each gallery item always has a thumbnail. Only models that have actually been
 * fitted to the Alien Cat and wired to Snow360SkinnedWardrobe are equipable.
 * Add future preview images in public/style-studio/previews/ and model support
 * separately; a preview image alone does not create a wearable GLB.
 */
export const WARDROBE_CATEGORIES = Object.freeze([
  {
    id: "tops", slot: "top", label: "Tops", short: "Tops",
    icon: "/style-studio/previews/bubblegum-vest.png",
    items: [
      { id: "none", label: "No top", image: "/style-studio/previews/none.svg", ready: true },
      { id: "bubblegum-vest", label: "Bubblegum Vest", image: "/style-studio/previews/bubblegum-vest.png", ready: true, note: "Rigged for Alien Cat" },
      { id: "cloud-hoodie", label: "Cloud Hoodie", image: "/style-studio/previews/cloud-hoodie.svg", ready: false },
      { id: "star-fleece", label: "Starlight Fleece", image: "/style-studio/previews/star-fleece.svg", ready: false },
    ],
  },
  {
    id: "bottoms", slot: "bottom", label: "Bottoms", short: "Bottoms",
    icon: "/style-studio/previews/snow-pants.svg",
    items: [
      { id: "none", label: "No bottoms", image: "/style-studio/previews/none.svg", ready: true },
      { id: "snow-pants", label: "Candy Snow Pants", image: "/style-studio/previews/snow-pants.svg", ready: false },
      { id: "snow-skirt", label: "Snowbell Skirt", image: "/style-studio/previews/snow-skirt.svg", ready: false },
    ],
  },
  {
    id: "shoes", slot: "shoes", label: "Shoes", short: "Shoes",
    icon: "/style-studio/previews/moon-boots.svg",
    items: [
      { id: "none", label: "Bare paws", image: "/style-studio/previews/none.svg", ready: true },
      { id: "moon-boots", label: "Moon Boots", image: "/style-studio/previews/moon-boots.svg", ready: false },
      { id: "snow-sneakers", label: "Snow Sneakers", image: "/style-studio/previews/snow-sneakers.svg", ready: false },
    ],
  },
  {
    id: "hats", slot: "hat", label: "Hats", short: "Hats",
    icon: "/style-studio/previews/star-beanie.svg",
    items: [
      { id: "none", label: "No hat", image: "/style-studio/previews/none.svg", ready: true },
      { id: "star-beanie", label: "Star Beanie", image: "/style-studio/previews/star-beanie.svg", ready: false },
      { id: "cloud-earflap", label: "Cloud Earflaps", image: "/style-studio/previews/cloud-earflap.svg", ready: false },
    ],
  },
  {
    id: "suits", slot: "suit", label: "Suits", short: "Suits",
    icon: "/style-studio/previews/snow-suit.svg",
    items: [
      { id: "none", label: "No suit", image: "/style-studio/previews/none.svg", ready: true },
      { id: "snow-suit", label: "Star Snowsuit", image: "/style-studio/previews/snow-suit.svg", ready: false },
      { id: "candy-suit", label: "Candy Onesie", image: "/style-studio/previews/candy-suit.svg", ready: false },
    ],
  },
  {
    id: "scarves", slot: "scarf", label: "Scarves", short: "Scarves",
    icon: "/style-studio/previews/marshmallow-scarf.svg",
    items: [
      { id: "none", label: "No scarf", image: "/style-studio/previews/none.svg", ready: true },
      { id: "marshmallow-scarf", label: "Marshmallow Scarf", image: "/style-studio/previews/marshmallow-scarf.svg", ready: false },
      { id: "frost-scarf", label: "Frost Knit Scarf", image: "/style-studio/previews/frost-scarf.svg", ready: false },
    ],
  },
  {
    id: "accessories", slot: "accessory", label: "Accessories", short: "Extras",
    icon: "/style-studio/previews/heart-backpack.svg",
    items: [
      { id: "none", label: "No accessories", image: "/style-studio/previews/none.svg", ready: true },
      { id: "heart-backpack", label: "Heart Backpack", image: "/style-studio/previews/heart-backpack.svg", ready: false },
      { id: "star-bow", label: "Star Bow", image: "/style-studio/previews/star-bow.svg", ready: false },
    ],
  },
]);

export const WARDROBE_SLOTS = Object.freeze(WARDROBE_CATEGORIES.map(category => category.slot));

export function isReadyWardrobeItem(slot, itemId) {
  if (itemId == null || itemId === "none") return true;
  const category = WARDROBE_CATEGORIES.find(candidate => candidate.slot === slot);
  return !!category?.items.some(item => item.id === itemId && item.ready);
}
