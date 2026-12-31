import type { SVGProps } from "react";

export type EquipmentIconName =
  | "armchair" | "scan" | "wind" | "wrench" | "calendar-check"
  | "gauge" | "package" | "shield-check" | "clipboard-check"
  | "activity" | "history" | "chart-column" | "building-2" | "plus" | "search";

interface EquipmentIconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: EquipmentIconName;
  size?: number;
}

/** Lucide icon sprite shared by equipment screens; inherits the surrounding text color. */
export default function EquipmentIcon({ name, size = 17, ...props }: EquipmentIconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <use href={"./icons.svg#" + name} />
    </svg>
  );
}
