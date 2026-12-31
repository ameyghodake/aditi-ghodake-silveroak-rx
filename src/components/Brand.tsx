type BrandProps = { compact?: boolean; onHome?: () => void };

export default function Brand({ compact = false, onHome }: BrandProps) {
  const logoSource = compact
    ? "./silver-oak-dentistry-logo-reversed.svg"
    : "./silver-oak-dentistry-logo.svg";

  return (
    <a
      className={`brand-lockup${compact ? " compact" : ""}`}
      href="#home"
      onClick={event => {
        if (onHome) {
          event.preventDefault();
          onHome();
        }
      }}
      aria-label="Silver Oak Dentistry home"
    >
      <img
        className="brand-logo"
        src={logoSource}
        alt=""
        width="1320"
        height="400"
        decoding="async"
      />
    </a>
  );
}
