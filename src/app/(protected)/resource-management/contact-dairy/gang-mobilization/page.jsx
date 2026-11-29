import { redirect } from "next/navigation";

// Gang Mobilization and Gang List now live as tabs inside Gang Tracker; old links land there.
export default function Page() {
  redirect("/resource-management/contact-dairy/gang-tracker?tab=mobilization");
}
