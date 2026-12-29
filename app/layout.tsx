import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./responsive.css";
import "./recruiting.css";
import "./screening.css";
import "./refinements.css";
import "./calendar.css";
import "./tasks.css";
export const metadata = {
  title: "Insight — HR for growing teams",
  description:
    "Manage your people, onboarding, leave and attendance in one workspace.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
