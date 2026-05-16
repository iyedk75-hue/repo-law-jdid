export default function AdminHero({
  kicker,
  title,
  intro,
  sideContent = null,
  className = '',
  contentClassName = '',
  textClassName = '',
  titleClassName = '',
  introClassName = '',
}) {
  return (
    <section className={`cand-hero-bg relative px-8 py-12 sm:px-12 sm:py-16 cand-enter cand-d1 ${className}`.trim()}>
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 start-1/4 h-72 w-72 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="absolute -bottom-16 end-1/6 h-56 w-56 rounded-full bg-orange-400/15 blur-3xl" />
      </div>
      <div className={`relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between ${contentClassName}`.trim()}>
        <div className={`max-w-xl space-y-3 ${textClassName}`.trim()}>
          <p className="cand-overline">{kicker}</p>
          <h2 className={`cand-display text-4xl sm:text-5xl ${titleClassName}`.trim()}>{title}</h2>
          {intro ? (
            <p className={`text-sm leading-relaxed ${introClassName}`.trim()} style={{ color: '#a8a29e' }}>
              {intro}
            </p>
          ) : null}
        </div>
        {sideContent}
      </div>
    </section>
  );
}
