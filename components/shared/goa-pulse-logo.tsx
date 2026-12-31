import Image from "next/image";

export function GoaPulseLogo() {
  return (
    <Image
      className="goa-logo"
      src="/goa-pulse.svg"
      alt="GOA Pulse"
      width={854}
      height={237}
      priority
      unoptimized
    />
  );
}
