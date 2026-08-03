/** Mesh de marca — login (hero) e workspace (atmosfera). */
export function BrandMesh({ className = "nx-brand-plane__mesh" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 800 900"
      fill="none"
      aria-hidden
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        className="nx-mesh-path nx-mesh-path--a"
        d="M80 160C180 120 260 220 340 200C440 176 470 80 560 96C650 112 690 190 760 150"
        stroke="var(--nx-signal)"
        strokeOpacity="0.42"
        strokeWidth="1.25"
        strokeDasharray="6 10"
      />
      <path
        className="nx-mesh-path nx-mesh-path--b"
        d="M40 420C150 380 210 510 330 490C460 466 500 340 620 360C710 376 760 450 790 430"
        stroke="var(--nx-brand-mesh)"
        strokeWidth="1.25"
        strokeDasharray="5 11"
      />
      <path
        className="nx-mesh-path nx-mesh-path--c"
        d="M60 700C170 640 250 760 370 730C490 700 540 600 660 620C730 632 770 690 800 680"
        stroke="var(--nx-signal)"
        strokeOpacity="0.28"
        strokeWidth="1.25"
        strokeDasharray="4 12"
      />
      <path
        className="nx-mesh-path nx-mesh-path--d"
        d="M20 280C130 250 200 320 310 300C420 278 480 200 590 220C680 236 730 290 800 270"
        stroke="var(--nx-brand-mesh)"
        strokeOpacity="0.5"
        strokeWidth="1"
        strokeDasharray="3 14"
      />
      <circle className="nx-mesh-node nx-mesh-node--a" cx="180" cy="160" r="2.5" style={{ animationDelay: "0s" }} />
      <circle className="nx-mesh-node nx-mesh-node--a" cx="340" cy="200" r="4" style={{ animationDelay: "2.4s" }} />
      <circle className="nx-mesh-node nx-mesh-node--a" cx="560" cy="96" r="3" style={{ animationDelay: "4.8s" }} />
      <circle className="nx-mesh-node nx-mesh-node--b" cx="330" cy="490" r="3.5" style={{ animationDelay: "0.8s" }} />
      <circle className="nx-mesh-node nx-mesh-node--b" cx="620" cy="360" r="3" style={{ animationDelay: "3.6s" }} />
      <circle className="nx-mesh-node nx-mesh-node--c" cx="370" cy="730" r="4" style={{ animationDelay: "1.2s" }} />
      <circle className="nx-mesh-node nx-mesh-node--d" cx="310" cy="300" r="2.5" style={{ animationDelay: "5.2s" }} />
      <circle className="nx-mesh-node nx-mesh-node--d" cx="590" cy="220" r="3" style={{ animationDelay: "1.8s" }} />
    </svg>
  );
}
