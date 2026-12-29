import Image from "next/image";
import { TreePalm } from "lucide-react";
import type { ReactNode } from "react";

export function CoastHero({
  title,
  accent,
  subtitle,
  tag = "Goa, India",
  image = "agonda-beach",
  script,
  children,
  variant = "short",
  aside,
}: {
  title: string;
  accent: string;
  subtitle: string;
  tag?: string;
  image?: string;
  script?: string;
  children?: ReactNode;
  aside?: ReactNode;
  variant?: "short" | "home" | "discover";
}) {
  return (
    <section className={"pp-hero pp-" + variant} data-photo={image}>
      <Image src={"/images/explore/" + image + ".jpg"} fill priority alt="" sizes="100vw" />
      <div className="pp-wrap pp-hero-inner">
        <div className="pp-copy">
          <span className="pp-loc">
            <TreePalm size={19} />
            {tag}
          </span>
          <h1>
            {title}
            {variant === "home" ? "" : " "}
            <em>{accent}</em>
          </h1>
          {variant === "home" && (
            <p className="pp-motto">
              <b>Experience</b> the place. <b>Understand</b> the place. <b>Improve</b> the place.
            </p>
          )}
          <p className="pp-sub">{subtitle}</p>
          {children}
        </div>
        {aside ||
          (script && (
            <div className="pp-script" aria-hidden="true">
              {script}
            </div>
          ))}
      </div>
    </section>
  );
}
