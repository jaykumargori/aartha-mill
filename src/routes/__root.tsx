import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import "../style.css";
import "../theme/aartha-fonts.css";
import "../theme/aartha-theme.css";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { title: "AARTHA Mill" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
  }),
  component: () => (
    <html>
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
});
