type BrandProps = { compact?: boolean; onHome?: () => void };

export default function Brand({ compact = false, onHome }: BrandProps) {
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
        src="./silver-oak-dentistry-logo.svg"
        alt=""
        width="800"
        height="800"
        decoding="async"
      />
    </a>
  );
}
