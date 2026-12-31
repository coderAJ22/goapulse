import type { PlaceCategory, FacilityType, IncidentCategory } from "@/types/database";

export interface CategoryMeta {
  value: PlaceCategory;
  label: string;
  shortLabel: string;
  description: string;
}

/**
 * UI labels mapped cleanly onto the canonical PlaceCategory enum from
 * types/database.ts (no ad-hoc schema changes).
 */
export const PLACE_CATEGORIES: CategoryMeta[] = [
  {
    value: "beach",
    label: "Beaches",
    shortLabel: "Beaches",
    description: "Shorelines, coves, and coastal stretches",
  },
  {
    value: "heritage",
    label: "Heritage sites",
    shortLabel: "Heritage",
    description: "Historic quarters, forts, and architecture",
  },
  {
    value: "nature",
    label: "Nature & wildlife",
    shortLabel: "Nature",
    description: "Backwaters, forests, and eco corridors",
  },
  {
    value: "viewpoint",
    label: "Viewpoints & attractions",
    shortLabel: "Attractions",
    description: "Scenic overlooks and iconic landmarks",
  },
  {
    value: "market",
    label: "Markets & dining",
    shortLabel: "Markets",
    description: "Local markets, cafés, and food streets",
  },
  {
    value: "cultural",
    label: "Cultural & experiences",
    shortLabel: "Culture",
    description: "Galleries, churches, and local craft walks",
  },
  {
    value: "transit",
    label: "Transit hubs",
    shortLabel: "Transit",
    description: "Ferries, bus stands, and parking access",
  },
  {
    value: "other",
    label: "Adventure & other",
    shortLabel: "Adventure",
    description: "Water sports, trails, and activity hubs",
  },
];

export const PLACE_CATEGORY_LABEL: Record<PlaceCategory, string> = PLACE_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.value] = item.shortLabel;
    return acc;
  },
  {} as Record<PlaceCategory, string>
);

export const FACILITY_TYPE_LABEL: Record<FacilityType, string> = {
  restroom: "Restroom",
  parking: "Parking",
  medical: "Medical aid",
  lifeguard: "Lifeguard post",
  waste_station: "Waste station",
  drinking_water: "Drinking water",
  info_desk: "Info desk",
  transit_stop: "Transit stop",
};

export const INCIDENT_CATEGORY_OPTIONS: Array<{
  value: IncidentCategory;
  label: string;
  hint: string;
}> = [
  {
    value: "waste",
    label: "Waste accumulation",
    hint: "Overflowing bins, litter on beach or walkways",
  },
  {
    value: "facility_issue",
    label: "Damaged or closed facility",
    hint: "Restrooms, lighting, signage, water stations",
  },
  {
    value: "traffic",
    label: "Parking or traffic problem",
    hint: "Full lots, blocked lanes, unsafe drop-off",
  },
  {
    value: "overcrowding",
    label: "Overcrowding",
    hint: "Heavy queues or congested entry points",
  },
  {
    value: "safety",
    label: "Safety concern",
    hint: "Slippery access, missing lifeguards, hazards",
  },
  {
    value: "infrastructure",
    label: "Infrastructure issue",
    hint: "Broken paths, railings, drainage, power",
  },
  {
    value: "environment",
    label: "Environmental impact",
    hint: "Dune damage, oil/debris, wildlife disturbance",
  },
  {
    value: "other",
    label: "Other issue",
    hint: "Any other visitor experience concern",
  },
];
