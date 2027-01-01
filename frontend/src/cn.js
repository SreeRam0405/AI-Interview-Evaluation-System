export function cn(...parts) {
  return parts
    .flat(Infinity)
    .flatMap((part) => {
      if (typeof part === "string") return part.trim().split(/\s+/);
      if (part && typeof part === "object")
        return Object.keys(part).filter((key) => part[key]);
      return [];
    })
    .filter(Boolean)
    .join(" ");
}
