import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Brain,
  Compass,
  MapPin,
  ShieldCheck,
  Route,
  Users,
  TreePalm,
  Waves,
  HardHat,
} from "lucide-react";
import { SiteHeader } from "@/components/shared/site-header";
import { GoaPulseLogo } from "@/components/shared/goa-pulse-logo";
import { CoastHero } from "@/components/shared/coast-hero";
import { CoastFooter } from "@/components/shared/coast-footer";
import { CoastSearch } from "@/components/shared/coast-search";
import { CoastMap } from "@/components/explore/coast-map";
import { PlaceCard } from "@/components/explore/place-card";
import { enrichPlaces, loadExploreDataset } from "@/components/explore/lib/explore-api";

import cartography from "@/components/command/goa.webp";
import { formatTimestamp } from "@/lib/utils/format";

export default async function HomePage() {
  const data = await loadExploreDataset();
  const places = enrichPlaces(data);
  const zones = data.zoneAnalyses;
  const highest = zones.find((z) => z.score !== null);
  const lowest = [...zones].reverse().find((z) => z.score !== null);
  const calmer = places.find((p) => p.zone_id === lowest?.zone_id);

  const modules = [
    {
      title: "Explore",
      photo: "/images/explore/benaulim-beach.jpg",
      icon: Compass,
      href: "/explore",
      text: "Find beaches and landmarks, check conditions and plan your trip.",
    },
    {
      title: "Intelligence",
      photo: cartography.src,
      icon: Brain,
      href: "/intelligence",
      text: "Compare pressure across Goa and see how visitor flow could change.",
    },
    {
      title: "Command",
      photo: "/images/explore/chapora-fort.jpg",
      icon: ShieldCheck,
      href: "/command",
      text: "Review incidents, assign field teams and track their progress.",
    },
  ];
  const highlights = ["agonda-beach", "fontainhas", "chapora-fort"]
    .map((slug) => places.find((p) => p.slug === slug))
    .filter((p) => !!p);
  return (
    <div className="coastal">
      <SiteHeader />
      <main>
        <CoastHero
          tag="Our first destination · Goa"
          variant="home"
          title={<GoaPulseLogo />}
          subtitle="Plan a trip around Goa’s beaches and heritage sites with local guidance on crowds, facilities and the best times to visit."
          aside={
            <aside className="pp-status">
              <div>
                <h2>Goa at a glance</h2>
                <small>{data.provenance.source === "demo" ? "Demo data" : "Zone data"}</small>
              </div>
              <div>
                <Users />
                <p>
                  Highest pressure<strong>{highest?.name.split(" (")[0] || "No reading"}</strong>
                </p>
                <b data-pressure={highest?.level}>{highest?.score ?? "–"}</b>
              </div>
              <div>
                <Waves />
                <p>
                  Lowest pressure<strong>{lowest?.name.split(" (")[0] || "No reading"}</strong>
                </p>
                <b data-pressure={lowest?.level}>{lowest?.score ?? "–"}</b>
              </div>
              <Link href="/intelligence">
                Compare {zones.length} zones <ArrowRight size={17} />
              </Link>
            </aside>
          }
        >
          <CoastSearch />
        </CoastHero>
        <div className="pp-wrap pp-lift">
          <div className="pp-modules">
            {modules.map(({ title, photo, icon: Icon, href, text }) => (
              <Link key={title} href={href} className="pp-module">
                <div className="pp-module-art">
                  <Image src={photo} alt="" fill sizes="160px" unoptimized />
                </div>
                <div>
                  <h2>
                    <i>
                      <Icon size={20} />
                    </i>
                    PlacePulse {title}
                  </h2>
                  <p>{text}</p>
                </div>
                <span className="pp-arrow">
                  <ArrowRight size={19} />
                </span>
              </Link>
            ))}
          </div>
          <section className="pp-pulse">
            <div>
              <div className="pp-eyebrow">
                <Activity /> Destination intelligence
              </div>
              <h2>
                Where is it quieter
                <br /> in <em>Goa?</em>
              </h2>
              <p>
                Each zone gets a pressure score out of 100 based on crowds, traffic, facilities and
                reported issues. A lower score suggests a quieter visit.
              </p>
              <Link className="pp-cta" href="/intelligence">
                Understand the scores <ArrowRight size={17} />
              </Link>
            </div>
            <CoastMap places={places} zones={zones} initialHeat />
            <div className="pp-zones">
              <div>
                <h3>Zone pressure</h3>
                <small>{data.provenance.source === "demo" ? "Simulated" : "Latest"}</small>
              </div>
              {zones.map((z) => (
                <Link href={"/explore?zone=" + z.slug} key={z.zone_id} data-pressure={z.level}>
                  <span>{z.name.split(" (")[0]}</span>
                  <b>{z.score ?? "–"}</b>
                  <i style={{ width: (z.score || 0) + "%" }} />
                </Link>
              ))}
              <small>
                Updated {formatTimestamp(data.provenance.fetchedAt)} IST ·{" "}
                {data.provenance.confidence} confidence
              </small>
            </div>
          </section>
          <section className="pp-picks">
            <div className="pp-split">
              <div>
                <span className="pp-eyebrow">
                  <TreePalm size={19} /> On the coast
                </span>
                <h2>Discover Goa</h2>
              </div>
              <Link href="/explore">
                All places <ArrowRight size={17} />
              </Link>
            </div>
            <div className="pp-three">
              {(highlights.length === 3 ? highlights : places.slice(0, 3)).map((p) => (
                <PlaceCard place={p} key={p.id} compact />
              ))}
            </div>
          </section>
          <div className="pp-quick">
            <Link href="/explore/planner">
              <Route /> Plan your trip <ArrowUpRight />
            </Link>
            <Link href={calmer ? "/explore/places/" + calmer.slug : "/explore/map"}>
              <MapPin /> {calmer ? "Visit " + calmer.name : "Open map"} <ArrowUpRight />
            </Link>
            <Link href={"/field"}>
              <HardHat /> Field assignments <ArrowUpRight />
            </Link>
          </div>
        </div>
      </main>
      <CoastFooter />
    </div>
  );
}

export const dynamic = "force-dynamic";
