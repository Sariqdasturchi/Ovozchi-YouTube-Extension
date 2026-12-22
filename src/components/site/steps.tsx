export interface Step {
  title: string;
  text: string;
}

export function Steps({ items, className = "" }: { items: Step[]; className?: string }) {
  return (
    <ol className={`grid gap-6 md:grid-cols-3 md:gap-10 ${className}`}>
      {items.map((item, i) => (
        <li key={item.title} className="flex gap-4 md:flex-col md:gap-[18px]">
          <span
            aria-hidden="true"
            className="w-[34px] shrink-0 text-[40px] leading-none font-bold tracking-[-0.05em] text-leaf md:w-auto md:text-[72px]"
          >
            {i + 1}
          </span>
          <div>
            <h3 className="text-[19px] leading-tight font-semibold tracking-[-0.02em] md:text-2xl">
              {item.title}
            </h3>
            <p className="mt-1.5 text-body">{item.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
