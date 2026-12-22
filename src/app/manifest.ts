import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "dayslip · your year in squares & daily receipt",
    short_name: "dayslip",
    description:
      "Colour one square a day across your custom grids and turn today's colours into a printable daily receipt slip & floating desktop widget.",
    start_url: "/journals",
    display: "standalone",
    background_color: "#F5EFE6",
    theme_color: "#C85A32",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
