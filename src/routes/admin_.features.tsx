import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "./admin";

export const Route = createFileRoute("/admin_/features")({
  head: () => ({ meta: [{ title: "Feature Management | Admin" }] }),
  component: AdminFeaturesRoute,
});

function AdminFeaturesRoute() {
  return <AdminPage initialTab="features" />;
}
