import { CustomerAccount } from "@/components/store/customer-account";

export const metadata = {
  title: "My account | A3 Prime Store",
  robots: { index: false },
};

export default function AccountPage() {
  return <CustomerAccount standalone />;
}
