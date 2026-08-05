import { redirect } from "next/navigation";

export default function SubmitVehiclePage() {
  redirect("/dashboard/vehicles/new");
}
