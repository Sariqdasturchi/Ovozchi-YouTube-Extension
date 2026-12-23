import { H3 } from "@/components/site/styles";

export interface Step {
  title: string;
  text: string;
}

/** Oq fonda turadigan qadamlar. */
export function Steps({
  items,
  className = "",
}: {
  items: Step[];
  className?: string;
}) {
  return (
    <ol className={`grid gap-[30px] md:grid-cols-3 md:gap-6 ${className}`}>
      {items.map((item, i) => (
        <li key={item.title} className="border-t-2 border-ground pt-5">
          <span aria-hidden="true" className="text-xl font-extrabold">
            {i + 1}
          </span>
          <h3 className={`${H3} mt-3.5 mb-2 md:mt-[52px]`}>{item.title}</h3>
          <p className="text-[#3c3c42]">{item.text}</p>
        </li>
      ))}
    </ol>
  );
}
