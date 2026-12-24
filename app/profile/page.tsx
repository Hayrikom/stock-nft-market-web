import { MyNfts } from "../../components/MyNfts";
import { WalletPanel } from "../../components/WalletPanel";
import { ProfileMargins } from "../../components/shell/PageDoodles";

// Masaustunde: solda cuzdan notu, sagda My NFTs notu ve polaroid kartlar.
// Telefonda alt alta. (Her bilesen kendi kagit notunu kendisi cizer.)
export default function ProfilePage() {
  return (
    <div className="relative mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)] gap-8 pt-2 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
      <ProfileMargins />
      <WalletPanel />
      <MyNfts />
    </div>
  );
}
