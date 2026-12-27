import { ModuleShell } from "@/components/shared/module-shell";

export default function ExplorePage() {
  return (
    <ModuleShell
      activePath="/explore"
      title="PlacePulse Explore"
      subtitle="Tourist-facing discovery, interactive destination maps, quieter alternative recommendations, trip itineraries, and issue reporting."
      owner="Member 1 — Explore"
      branch="feat/explore"
      ownedPaths={[
        "app/explore/**",
        "components/explore/**",
        "app/api/itineraries/**",
        "app/api/reports/**",
      ]}
      nextSteps={[
        "Destination overview & place discovery list backed by /api/places",
        "Client-side Leaflet + OpenStreetMap map with pressure legend",
        "Place detail page with DataSourceBadge and quieter alternatives",
        "Authenticated saved itinerary builder",
        "Tourist issue reporting form persisting to incidents",
      ]}
    />
  );
}
